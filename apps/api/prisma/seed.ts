import { AdminRole, PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { ID_FESTIVAL_2027 } from '../src/common/constants/eventos.constants';
import { FESTIVAL_2027 } from './conteudo/festival-2027';
import { semearEvento } from './conteudo/semear';

const prisma = new PrismaClient();

// Tipos de documento. Os reaproveitáveis ficam no perfil e valem para várias inscrições;
// os outros são enviados em cada inscrição.
const TIPOS_DOCUMENTO: Array<{ slug: string; nome: string; reaproveitavel: boolean }> = [
  { slug: 'identidade', nome: 'Documento de identidade (RG ou CNH)', reaproveitavel: true },
  { slug: 'comprovante-residencia', nome: 'Comprovante de residência', reaproveitavel: true },
  { slug: 'atestado-medico', nome: 'Atestado médico', reaproveitavel: true },
  { slug: 'comprovante-natacao', nome: 'Comprovante de habilidade', reaproveitavel: true },
  { slug: 'documento-responsavel', nome: 'Documento do responsável', reaproveitavel: true },
  { slug: 'termo-menor', nome: 'Autorização do responsável (termo do menor)', reaproveitavel: false },
  { slug: 'declaracao-categoria', nome: 'Declaração de categoria', reaproveitavel: false },
  { slug: 'termo-responsabilidade', nome: 'Termo de responsabilidade assinado', reaproveitavel: false },
];

async function semearTiposDocumento() {
  for (const [i, tipo] of TIPOS_DOCUMENTO.entries()) {
    // O nome pode ter sido editado no painel: o seed só cria, não renomeia.
    await prisma.tipoDocumento.upsert({
      where: { slug: tipo.slug },
      update: { reaproveitavel: tipo.reaproveitavel, ordem: i + 1 },
      create: { slug: tipo.slug, nome: tipo.nome, reaproveitavel: tipo.reaproveitavel, ordem: i + 1 },
    });
  }
}

async function main() {
  const adminEmail = (
    process.env.ADMIN_INITIAL_EMAIL || 'admin@saquarema.rj.gov.br'
  )
    .trim()
    .toLowerCase();
  const adminNameRaw = (process.env.ADMIN_INITIAL_NAME || '').trim();
  const adminName =
    adminNameRaw.length >= 3
      ? adminNameRaw
      : 'Administrador Festival de Verão';
  const adminPassword = process.env.ADMIN_INITIAL_PASSWORD;

  if (adminPassword && adminPassword.length >= 8) {
    const cidadaoConflitante = await prisma.user.findUnique({
      where: { email: adminEmail },
      select: { id: true },
    });
    if (cidadaoConflitante) {
      throw new Error(
        'ADMIN_INITIAL_EMAIL já está em uso por uma conta de cidadão. Configure um e-mail exclusivo para a organização.',
      );
    }

    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await prisma.adminUser.upsert({
      where: { email: adminEmail },
      update: {
        ...(adminNameRaw.length >= 3 ? { nome: adminName } : {}),
        passwordHash,
        role: AdminRole.ADMIN,
        ativo: true,
        deveTrocarSenha: false,
      },
      create: {
        nome: adminName,
        email: adminEmail,
        passwordHash,
        role: AdminRole.ADMIN,
        ativo: true,
        deveTrocarSenha: false,
      },
    });
  }

  // Tipos de documento antes do conteúdo: as modalidades novas se ligam a eles pelo slug.
  await semearTiposDocumento();

  // Eventos mantidos no código. Evento novo = arquivo novo em prisma/conteudo + uma linha aqui.
  await semearEvento(prisma, FESTIVAL_2027);

  // Fora da programação de janeiro de 2027: saem do Festival, a não ser que alguém já tenha se inscrito.
  await prisma.modalidade.deleteMany({
    where: {
      slug: { in: ['skimboard', 'canoagem-de-velocidade'] },
      eventoId: ID_FESTIVAL_2027,
      categorias: { every: { inscricoes: { none: {} } } },
      fotos: { none: {} },
    },
  });

  await prisma.categoria.deleteMany({
    where: {
      slug: {
        in: [
          'canoa-oc6-masculina-junior',
          'canoa-oc6-feminina-junior',
          'canoa-oc6-mista-55',
        ],
      },
      modalidade: { eventoId: ID_FESTIVAL_2027 },
      inscricoes: { none: {} },
    },
  });
}

if (require.main === module) {
  main()
    .then(async () => {
      await prisma.$disconnect();
    })
    .catch(async (err) => {
      console.error('Erro ao executar seed do Festival de Verão:', err);
      await prisma.$disconnect();
      process.exit(1);
    });
}
