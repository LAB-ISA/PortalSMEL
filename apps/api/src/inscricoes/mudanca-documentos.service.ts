import { Injectable } from '@nestjs/common';
import { InscricaoStatus, Prisma } from '@prisma/client';
import { STATUS_QUE_OCUPAM_VAGA } from '../common/constants/inscricao-vagas.constants';
import { MailService } from '../mail/mail.service';
import {
  donoChaveDoIntegrante,
  InscricaoEstadoService,
  prova,
  tiposExigidos,
} from './inscricao-estado.service';
import { COM_PRAZO, documentosExigidos, novoPrazo, PRAZO_DIAS } from './inscricao-regras';

/** Inscrição que passou a precisar de um documento que a modalidade começou a pedir. */
export interface InscricaoAfetada {
  inscricaoId: string;
  protocolo: string;
  anterior: InscricaoStatus;
  novo: InscricaoStatus;
  para: string;
  nome: string;
  prova: string;
  /** Nomes dos documentos novos que ainda faltam (pendentes ou recusados) em algum atleta. */
  faltando: string[];
}

/**
 * Quando a organização muda os documentos exigidos de uma modalidade, as inscrições que já existem passam a seguir a
 * lista nova na hora: quem não tem um documento novo volta para "faltam documentos" (mesmo se estava confirmado),
 * ganha pelo menos 7 dias de prazo e recebe um e-mail. Quem está na lista de espera é recalculado ao ser promovido.
 */
@Injectable()
export class MudancaDocumentosService {
  constructor(
    private readonly estado: InscricaoEstadoService,
    private readonly mail: MailService,
  ) {}

  /** Roda dentro da transação que gravou a lista nova. `adicionados`: ids dos tipos que a modalidade passou a pedir. */
  async recalcularModalidade(
    tx: Prisma.TransactionClient,
    modalidadeId: string,
    adicionados: string[],
    agora: Date,
  ): Promise<InscricaoAfetada[]> {
    // Mesma ordem de trava em todo lugar, para duas mudanças ao mesmo tempo não se travarem.
    const categorias = await tx.categoria.findMany({ where: { modalidadeId }, select: { id: true } });
    for (const id of categorias.map((c) => c.id).sort()) await this.estado.travarCategoria(tx, id);

    const inscricoes = await tx.inscricao.findMany({
      where: { categoria: { modalidadeId }, status: { in: STATUS_QUE_OCUPAM_VAGA } },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    });

    const afetadas: InscricaoAfetada[] = [];
    for (const { id } of inscricoes) {
      const { anterior, novo } = await this.estado.recalcular(tx, id, agora);
      if (adicionados.length === 0) continue;

      const i = await this.estado.carregar(tx, id);
      const novos = tiposExigidos(i.categoria).filter((t) => adicionados.includes(t.id));
      const docs = await this.estado.documentosPorDono(tx, i);
      const faltando = novos
        .filter((t) =>
          i.integrantes.some((g) =>
            documentosExigidos([t], docs.get(donoChaveDoIntegrante(g)) ?? [], i.id).some(
              (d) => d.status === 'pendente' || d.status === 'recusado',
            ),
          ),
        )
        .map((t) => t.nome);
      if (faltando.length === 0) continue;

      await this.estado.registrar(tx, id, 'documento', `A modalidade passou a pedir: ${faltando.join(', ')}`);
      // Quem já estava correndo contra o prazo não pode ficar com menos de 7 dias para o documento novo.
      const minimo = novoPrazo(agora);
      if (COM_PRAZO.includes(novo) && !i.filaConfirmarAte && (!i.prazoEm || i.prazoEm < minimo)) {
        await tx.inscricao.update({ where: { id }, data: { prazoEm: minimo, avisoPrazoEnviadoEm: null } });
      }
      afetadas.push({
        inscricaoId: id,
        protocolo: i.protocolo,
        anterior,
        novo,
        para: i.user.email,
        nome: i.user.nomeCompleto,
        prova: prova(i.categoria),
        faltando,
      });
    }
    return afetadas;
  }

  /** E-mail para cada responsável. Chamar depois que a transação fechou. */
  async avisar(afetadas: InscricaoAfetada[]): Promise<void> {
    for (const a of afetadas) {
      await this.mail.avisar({
        para: a.para,
        nome: a.nome,
        assunto: 'Um documento novo foi pedido na sua inscrição',
        paragrafos: [
          `A organização de ${a.prova} passou a pedir: ${a.faltando.join(', ')}.`,
          `Envie pela página da inscrição ${a.protocolo} em até ${PRAZO_DIAS} dias. Sem o documento, a inscrição é cancelada e a vaga vai para a lista de espera.`,
        ],
        caminho: `/minha-conta/inscricoes/${a.inscricaoId}`,
        rotuloLink: 'Enviar o documento',
      });
    }
  }
}
