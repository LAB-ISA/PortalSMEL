import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { StorageService } from '../common/storage/storage.service';
import { ESCOPO_PERFIL } from '../documentos-pessoa/documentos-pessoa.service';
import { donoChaveDoIntegrante } from '../inscricoes/inscricao-estado.service';
import { donoChaveDaMatricula } from '../matriculas/matriculas.service';
import { PrismaService } from '../prisma/prisma.service';

const FUSO = 'America/Sao_Paulo';
const DIA_MS = 24 * 60 * 60 * 1000;
const PAGINA = 200;
const PADRAO_DIAS = 90;
const MINIMO_DIAS = 30;
const ENCERRADAS = ['CANCELADA', 'RECUSADA'] as const;

/** Dias que um documento sem uso fica guardado (`DOCUMENTOS_RETENCAO_DIAS`): 90 por padrão, nunca menos de 30. */
export function diasDeRetencao(valor: string | undefined): number {
  const n = Number(valor);
  if (!valor || !Number.isFinite(n)) return PADRAO_DIAS;
  return Math.max(MINIMO_DIAS, Math.floor(n));
}

interface DocumentoCandidato {
  id: string;
  donoChave: string;
  escopo: string;
  caminhoArquivo: string;
}

/**
 * Prazo para apagar documentos (LGPD): o RG, o atestado e o termo não ficam guardados para sempre. Todo dia, às 3h30,
 * apaga (linha e arquivo) o que parou de ter uso há mais do que o prazo. Quem precisar de novo envia de novo.
 */
@Injectable()
export class RetencaoDocumentosService {
  private readonly logger = new Logger(RetencaoDocumentosService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  @Cron('30 3 * * *', { name: 'retencao-documentos', timeZone: FUSO })
  async tarefa(): Promise<void> {
    try {
      const { apagados } = await this.verificar(new Date(), diasDeRetencao(process.env.DOCUMENTOS_RETENCAO_DIAS));
      if (apagados) this.logger.log(`${apagados} documento(s) apagado(s) pelo prazo de retenção.`);
    } catch (erro) {
      this.logger.error(`Falha ao apagar documentos vencidos: ${(erro as Error).message}`);
    }
  }

  async verificar(agora: Date, dias: number): Promise<{ apagados: number }> {
    const corte = new Date(agora.getTime() - dias * DIA_MS);
    let apagados = 0;
    let cursor: string | null = null;
    for (;;) {
      const candidatos: DocumentoCandidato[] = await this.prisma.documentoPessoa.findMany({
        where: { updatedAt: { lt: corte }, ...(cursor ? { id: { gt: cursor } } : {}) },
        orderBy: { id: 'asc' },
        take: PAGINA,
        select: { id: true, donoChave: true, escopo: true, caminhoArquivo: true },
      });
      if (!candidatos.length) break;
      cursor = candidatos[candidatos.length - 1].id;

      const vencidos = await this.vencidos(candidatos, corte);
      if (vencidos.length) {
        await this.prisma.documentoPessoa.deleteMany({ where: { id: { in: vencidos.map((d) => d.id) } } });
        await this.storage.excluirArquivos(vencidos.map((d) => d.caminhoArquivo));
        apagados += vencidos.length;
      }
      if (candidatos.length < PAGINA) break;
    }
    return { apagados };
  }

  private async vencidos(candidatos: DocumentoCandidato[], corte: Date): Promise<DocumentoCandidato[]> {
    const doPerfil = candidatos.filter((d) => d.escopo === ESCOPO_PERFIL);
    const especificos = candidatos.filter((d) => d.escopo !== ESCOPO_PERFIL);
    const semUsoPerfil = await this.semUsoDoPerfil(doPerfil, corte);
    const semUsoEspecifico = await this.semUsoEspecifico(especificos, corte);
    return candidatos.filter((d) => semUsoPerfil.has(d.id) || semUsoEspecifico.has(d.id));
  }

  /** Documento do perfil: vence quando o dono não tem inscrição ativa num evento que ainda não passou do prazo, nem matrícula ativa. */
  private async semUsoDoPerfil(docs: DocumentoCandidato[], corte: Date): Promise<Set<string>> {
    if (!docs.length) return new Set();
    const chaves = (tipo: string) => [...new Set(docs.filter((d) => d.donoChave.startsWith(`${tipo}:`)).map((d) => d.donoChave.slice(2)))];
    const usuarios = chaves('U');
    const dependentes = chaves('D');
    const cpfs = chaves('C');

    const ouIntegrante = [
      ...(usuarios.length ? [{ userId: { in: usuarios } }] : []),
      ...(dependentes.length ? [{ dependenteId: { in: dependentes } }] : []),
      ...(cpfs.length ? [{ cpf: { in: cpfs }, userId: null, dependenteId: null }] : []),
    ];
    const integrantes = ouIntegrante.length
      ? await this.prisma.integranteInscricao.findMany({
          where: {
            inscricao: {
              status: { notIn: [...ENCERRADAS] },
              categoria: { modalidade: { evento: { dataFim: { gte: corte } } } },
            },
            OR: ouIntegrante,
          },
          select: { userId: true, dependenteId: true, cpf: true },
        })
      : [];

    const ouMatricula = [
      ...(usuarios.length ? [{ userId: { in: usuarios }, dependenteId: null }] : []),
      ...(dependentes.length ? [{ dependenteId: { in: dependentes } }] : []),
    ];
    const matriculas = ouMatricula.length
      ? await this.prisma.matricula.findMany({
          where: { status: { not: 'CANCELADA' }, OR: ouMatricula },
          select: { userId: true, dependenteId: true },
        })
      : [];

    const emUso = new Set([...integrantes.map(donoChaveDoIntegrante), ...matriculas.map(donoChaveDaMatricula)]);
    return new Set(docs.filter((d) => !emUso.has(d.donoChave)).map((d) => d.id));
  }

  /** Documento de uma inscrição ou matrícula: vence quando ela acabou (evento, cancelamento ou recusa) há mais do que o prazo. */
  private async semUsoEspecifico(docs: DocumentoCandidato[], corte: Date): Promise<Set<string>> {
    if (!docs.length) return new Set();
    const ids = [...new Set(docs.map((d) => d.escopo))];
    const [inscricoes, matriculas] = await Promise.all([
      this.prisma.inscricao.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          status: true,
          canceladaEm: true,
          updatedAt: true,
          categoria: { select: { modalidade: { select: { evento: { select: { dataFim: true } } } } } },
        },
      }),
      this.prisma.matricula.findMany({
        where: { id: { in: ids } },
        select: { id: true, status: true, canceladaEm: true, updatedAt: true },
      }),
    ]);

    const encerradaAntes = (status: string, canceladaEm: Date | null, updatedAt: Date, encerradas: readonly string[]) =>
      encerradas.includes(status) && (canceladaEm ?? updatedAt) < corte;
    const vencido = new Map<string, boolean>();
    for (const i of inscricoes) {
      vencido.set(
        i.id,
        encerradaAntes(i.status, i.canceladaEm, i.updatedAt, ENCERRADAS) || i.categoria.modalidade.evento.dataFim < corte,
      );
    }
    for (const m of matriculas) vencido.set(m.id, encerradaAntes(m.status, m.canceladaEm, m.updatedAt, ['CANCELADA']));
    // Inscrição ou matrícula que não existe mais: o documento ficou órfão.
    return new Set(docs.filter((d) => vencido.get(d.escopo) ?? true).map((d) => d.id));
  }
}
