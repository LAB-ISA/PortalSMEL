"use client";

import { useEffect, useRef } from "react";
import { TextoPrivacidade } from "@/components/site/TextoPrivacidade";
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
  diasRetencao,
}: {
  secao: SecaoTermos | null;
  /** Prazo para apagar documentos, citado na política (vem da API). */
  diasRetencao: number;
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
              <TextoPrivacidade nivelTitulos={3} diasRetencao={diasRetencao} />
              <p>
                <a href="/privacidade" target="_blank" rel="noopener noreferrer" className="font-semibold text-azul-escuro underline">
                  Abrir a política em uma página
                  <span className="sr-only"> (abre em nova aba)</span>
                </a>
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
