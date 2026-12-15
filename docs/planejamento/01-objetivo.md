# 01. Objetivo

## Problema

A Secretaria Municipal de Esporte e Lazer fazia as inscrições dos eventos em formulários do Colab. Isso trazia três
problemas (detalhe em `docs/plano_arquitetura_festival_verao.md`, seção 1.1):

1. **Vagas e fila na mão.** Quando uma categoria lotava, era preciso editar o formulário para esconder a opção e mover
   os excedentes para a lista de espera manualmente.
2. **Recusa que derrubava tudo e documento repetido.** Um documento ilegível cancelava a inscrição inteira, e o
   capitão mandava RG e comprovante duas vezes.
3. **Modalidades fora do sistema.** Sete modalidades de água e praia acabaram sendo organizadas pelo WhatsApp pessoal
   dos coordenadores.

Além disso, as informações da Secretaria (eventos, projetos e escolinhas, notícias, calendário, resultados) ficavam
espalhadas.

## Público

- **Cidadão:** quem se inscreve num evento ou matricula alguém num projeto, para si, para um dependente ou para uma
  dupla ou equipe. Acessa sobretudo pelo celular.
- **Organização:** o admin geral da Secretaria e os gestores de cada modalidade, que analisam documentos, cuidam das
  vagas e da fila, fazem o check-in e lançam resultados.

## Onde quer chegar

Um portal único da Secretaria (`docs/superpowers/specs/2026-12-03-portal-esporte-lazer-design.md`):

- Todas as inscrições em eventos e as matrículas em projetos e escolinhas são feitas nele, com o mesmo fluxo.
- O cidadão tem um perfil só, guarda os documentos uma vez e acompanha tudo num lugar.
- Vagas, lista de espera e prazos são controlados automaticamente.
- A organização trabalha num painel: documentos, fila, check-in, avisos, resultados e relatórios.
- O Festival de Verão 2027 (a partir de 10/01/2027) é o primeiro evento do portal e mantém a identidade própria.

## Fora do escopo

- Pagamento: todos os eventos são gratuitos.
- Reserva de quadras e espaços esportivos.
- SMS pago e mensagens automáticas por WhatsApp (por enquanto, só o botão `wa.me` com a mensagem pronta).
- Ranking ou circuito anual: não há competição contínua durante o ano; ideias de competição cabem dentro de um evento.

## Anti-objetivos

- Atrasar a abertura das inscrições do Festival.
- Dois fluxos diferentes para inscrição em evento e matrícula em projeto.
- Obrigar o cidadão a reenviar o RG em cada inscrição.
- Um portal com cara de site genérico: ele deve parecer da Prefeitura, e o Festival deve continuar com a cara dele.
