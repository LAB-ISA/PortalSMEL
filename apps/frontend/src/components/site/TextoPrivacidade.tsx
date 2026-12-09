import type { ReactNode } from "react";

/** Quantos dias um documento sem uso fica guardado (o mesmo padrão de DOCUMENTOS_RETENCAO_DIAS na API). */
export const DIAS_RETENCAO_DOCUMENTOS = 90;

function Titulo({ nivel, children }: { nivel: 2 | 3; children: ReactNode }) {
  return nivel === 2 ? (
    <h2 className="mt-3 text-xl font-bold text-marinho">{children}</h2>
  ) : (
    <h3 className="mt-1 font-bold text-marinho">{children}</h3>
  );
}

/**
 * Política de privacidade (LGPD) do portal. Usada na página `/privacidade` e no modal do cadastro, que a mostram com
 * níveis de título diferentes.
 */
export function TextoPrivacidade({ nivelTitulos }: { nivelTitulos: 2 | 3 }) {
  return (
    <>
      <p>
        A Prefeitura de Saquarema, por meio da Secretaria Municipal de Esporte e Lazer, trata seus dados pessoais em conformidade com a Lei Geral
        de Proteção de Dados (Lei nº 13.709/2018 — LGPD).
      </p>

      <Titulo nivel={nivelTitulos}>Quais dados coletamos</Titulo>
      <p>
        Nome completo, CPF, data de nascimento, e-mail, telefone, cidade, bairro e gênero (os dois últimos opcionais); nas inscrições, o contato
        de emergência; dos dependentes e dos menores que você inscreve, os dados deles e a autorização do responsável legal; e os documentos que
        você envia para validação (documento de identidade, atestado médico, termos assinados).
      </p>

      <Titulo nivel={nivelTitulos}>Para que usamos</Titulo>
      <p>
        Identificar participantes, conferir faixas etárias e requisitos de cada categoria, controlar vagas e listas de espera, enviar avisos
        sobre suas inscrições e matrículas e comprovar autorizações de responsáveis legais. Também geramos números agregados e anônimos (por
        idade, gênero, bairro e modalidade) para a prestação de contas da Secretaria.
      </p>

      <Titulo nivel={nivelTitulos}>Quem tem acesso</Titulo>
      <p>
        Só a equipe autorizada da Secretaria e os gestores das modalidades em que você se inscreveu. Os documentos ficam em armazenamento
        privado, sem endereço público. Não vendemos nem compartilhamos suas informações com terceiros fora das finalidades públicas do evento ou
        de exigência legal. Sua imagem só é usada se você autorizar na inscrição.
      </p>

      <Titulo nivel={nivelTitulos}>Por quanto tempo guardamos</Titulo>
      <ul className="flex list-disc flex-col gap-1.5 pl-5">
        <li>Os dados da conta ficam enquanto ela existir. Você pode excluí-la quando quiser (veja abaixo).</li>
        <li>
          Os documentos enviados são apagados automaticamente {DIAS_RETENCAO_DOCUMENTOS} dias depois que deixam de ter uso: o evento terminou, a
          inscrição ou a matrícula foi cancelada ou recusada, ou você não tem mais inscrição ativa. Se precisar deles de novo, é só enviar outra vez.
        </li>
        <li>
          Números anônimos, sem nome nem CPF, continuam para a prestação de contas e o histórico dos eventos.
        </li>
      </ul>

      <Titulo nivel={nivelTitulos}>Seus direitos</Titulo>
      <p>Você pode, a qualquer momento:</p>
      <ul className="flex list-disc flex-col gap-1.5 pl-5">
        <li>
          <strong className="text-marinho">Ver e atualizar</strong> seus dados de contato em Minha conta › Meus dados.
        </li>
        <li>
          <strong className="text-marinho">Corrigir</strong> CPF, e-mail e data de nascimento procurando a Secretaria, porque esses dados não
          mudam pelo site.
        </li>
        <li>
          <strong className="text-marinho">Excluir sua conta</strong> em Minha conta › Meus dados › Excluir minha conta. Suas inscrições e
          matrículas ativas são canceladas (a vaga vai para a fila), seus documentos e os dos seus dependentes são apagados e seus dados pessoais
          são removidos; ficam só os números anônimos.
        </li>
        <li>
          <strong className="text-marinho">Pedir informações</strong> sobre como tratamos seus dados.
        </li>
      </ul>
      <p>
        Se não consegue entrar na sua conta, faça o pedido pessoalmente na Secretaria Municipal de Esporte e Lazer (Rua Coronel Madureira, 77,
        Centro, Saquarema, RJ), com um documento de identidade. A Secretaria não pede sua senha por telefone, WhatsApp ou e-mail.
      </p>
    </>
  );
}
