"use client";

import { useEffect, useRef } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";

export type SecaoTermos = "termos" | "privacidade";

/**
 * Modal nativo (<dialog>) com os Termos de Uso e a Política de Privacidade (LGPD).
 * Mantém a pessoa na tela de cadastro sem perder os campos já preenchidos.
 */
export function ModalTermos({
  secao,
  aoTrocarSecao,
  aoFechar,
}: {
  secao: SecaoTermos | null;
  aoTrocarSecao: (nova: SecaoTermos) => void;
  aoFechar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (secao && !el.open) el.showModal();
    if (!secao && el.open) el.close();
  }, [secao]);

  return (
    <dialog
      ref={dialogo}
      aria-labelledby="modal-termos-titulo"
      onClose={aoFechar}
      onClick={(e) => {
        if (e.target === dialogo.current) aoFechar();
      }}
      className="m-auto w-[min(92vw,38rem)] max-h-[85dvh] overflow-hidden rounded-xl border border-linha bg-white p-0 text-tinta shadow-2xl backdrop:bg-tinta/60"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-linha bg-nevoa px-5 py-4 sm:px-6">
          <div>
            <h2 id="modal-termos-titulo" className="text-xl font-bold text-marinho">
              {secao === "privacidade" ? "Política de privacidade" : "Termos de uso"}
            </h2>
            <p className="mt-0.5 text-xs text-tinta-3">Secretaria Municipal de Esporte e Lazer · Prefeitura de Saquarema</p>
          </div>
          <button
            type="button"
            onClick={aoFechar}
            aria-label="Fechar janela"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-tinta-2 hover:bg-linha/50 hover:text-marinho"
          >
            <Icone nome="fechar" tamanho={20} />
          </button>
        </div>

        <div role="tablist" aria-label="Documentos legais" className="flex gap-2 border-b border-linha px-5 py-2.5 sm:px-6">
          {(
            [
              { id: "termos", rotulo: "Termos de uso" },
              { id: "privacidade", rotulo: "Política de privacidade" },
            ] as const
          ).map((aba) => {
            const ativa = secao === aba.id;
            return (
              <button
                key={aba.id}
                type="button"
                role="tab"
                aria-selected={ativa}
                onClick={() => aoTrocarSecao(aba.id)}
                className={cx(
                  "min-h-10 rounded-lg px-3.5 text-sm font-semibold transition-colors",
                  ativa ? "bg-azul-claro text-azul-escuro" : "text-tinta-2 hover:bg-nevoa",
                )}
              >
                {aba.rotulo}
              </button>
            );
          })}
        </div>

        <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-5 py-5 text-sm leading-relaxed text-tinta-2 sm:px-6">
          {secao === "privacidade" ? (
            <>
              <p>
                A Prefeitura de Saquarema, por meio da Secretaria Municipal de Esporte e Lazer, trata seus dados pessoais em conformidade com a Lei
                Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD).
              </p>
              <h3 className="mt-1 font-bold text-marinho">Quais dados coletamos</h3>
              <p>
                Nome completo, CPF, data de nascimento, e-mail, telefone, cidade, gênero (opcional), dados de dependentes vinculados e os documentos
                enviados para validação nas inscrições e matrículas.
              </p>
              <h3 className="mt-1 font-bold text-marinho">Para que usamos</h3>
              <p>
                Os dados servem exclusivamente para identificar participantes, conferir faixas etárias e requisitos de cada categoria, gerenciar
                vagas e listas de espera, enviar comunicações sobre suas inscrições e comprovar autorizações de responsáveis legais.
              </p>
              <h3 className="mt-1 font-bold text-marinho">Acesso e segurança</h3>
              <p>
                Documentos e dados pessoais ficam protegidos com acesso restrito à equipe autorizada da Secretaria. Não vendemos nem compartilhamos
                suas informações com terceiros fora das finalidades públicas do evento ou exigência legal.
              </p>
              <h3 className="mt-1 font-bold text-marinho">Seus direitos</h3>
              <p>
                Você pode atualizar seus dados de contato em Minha conta ou procurar a Secretaria Municipal de Esporte e Lazer para corrigir dados
                cadastrais (CPF, e-mail e nascimento) ou tirar dúvidas sobre o tratamento das suas informações.
              </p>
            </>
          ) : (
            <>
              <p>
                Ao criar sua conta no portal Esporte e Lazer de Saquarema, você concorda com as regras abaixo para uso da plataforma de eventos,
                projetos e escolinhas esportivas.
              </p>
              <h3 className="mt-1 font-bold text-marinho">1. Titularidade da conta</h3>
              <p>
                A conta titular é pessoal e exclusiva para maiores de 18 anos. Menores de idade participam vinculados como dependentes na conta de um
                responsável legal, que responde pelas informações e autorizações enviadas.
              </p>
              <h3 className="mt-1 font-bold text-marinho">2. Veracidade das informações</h3>
              <p>
                Você se compromete a informar dados verdadeiros e enviar documentos legíveis e autênticos. Informações falsas ou adulteradas podem
                levar ao cancelamento da inscrição ou matrícula.
              </p>
              <h3 className="mt-1 font-bold text-marinho">3. Uso da conta e segurança</h3>
              <p>
                Mantenha sua senha em sigilo e confirme seu endereço de e-mail para ativar o acesso. A Secretaria não pede sua senha por telefone,
                WhatsApp ou e-mail.
              </p>
              <h3 className="mt-1 font-bold text-marinho">4. Regulamentos específicos</h3>
              <p>
                Cada evento, modalidade ou escolinha possui critérios próprios de vagas, documentos e prazos, que devem ser observados no momento da
                inscrição.
              </p>
            </>
          )}
        </div>

        <div className="flex justify-end border-t border-linha bg-nevoa px-5 py-3.5 sm:px-6">
          <button type="button" onClick={aoFechar} className={botao("principal")}>
            Entendi e fechar
          </button>
        </div>
      </div>
    </dialog>
  );
}
