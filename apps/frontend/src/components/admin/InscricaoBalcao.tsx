"use client";

import type { DocumentoExigido } from "@festival-de-verao/shared-types";
import { useActionState, useState } from "react";
import { buscarPessoaBalcao, criarPessoaBalcao, enviarDocumentoBalcao, inscreverBalcao } from "@/app/admin/(painel)/acoes-balcao";
import { BotaoCamera } from "@/components/ui/BotaoCamera";
import { Icone } from "@/components/ui/Icone";
import type { GrupoCategorias } from "@/lib/balcao";
import { aplicarMascaraCpf, mascararCpf } from "@/lib/conta";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import { CAMISETAS } from "@/lib/inscricao";
import { prepararArquivos } from "@/lib/reduzir-foto";

type Pessoa = Record<string, string>;

const dataBr = (iso: string) => iso.split("-").reverse().join("/");

function Mensagem({ estado }: { estado: EstadoFormulario }) {
  if (!estado.erro) return null;
  return (
    <p role="alert" className="flex items-center gap-2 rounded-xl border-2 border-pink-escuro bg-pink-claro p-3 text-sm font-semibold text-pink-profundo">
      <Icone nome="alerta" /> {estado.erro}
    </p>
  );
}

function Campo({
  id,
  rotulo,
  erro,
  ajuda,
  ...resto
}: { id: string; rotulo: string; erro?: string; ajuda?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const descricao = [ajuda && `${id}-ajuda`, erro && `${id}-erro`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="rotulo">
        {rotulo}
      </label>
      <input id={id} className="campo" aria-invalid={erro ? true : undefined} aria-describedby={descricao} {...resto} />
      {ajuda && (
        <p id={`${id}-ajuda`} className="ajuda">
          {ajuda}
        </p>
      )}
      {erro && (
        <p id={`${id}-erro`} className="text-sm font-semibold text-pink-profundo">
          {erro}
        </p>
      )}
    </div>
  );
}

function Passo({ numero, titulo, children }: { numero: number; titulo: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`passo-${numero}`} className="flex flex-col gap-4 cartao p-5">
      <h2 id={`passo-${numero}`} className="flex items-center gap-3 text-lg font-bold">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-azul text-sm text-white">{numero}</span>
        {titulo}
      </h2>
      {children}
    </section>
  );
}

/** Passos 1 e 2 da inscrição no balcão: achar ou criar a conta pelo CPF e inscrever numa categoria. */
export function InscricaoBalcao({ evento, grupos }: { evento: string; grupos: GrupoCategorias[] }) {
  const [busca, buscar, buscando] = useActionState(buscarPessoaBalcao, estadoInicial);
  const [cadastro, cadastrar, cadastrando] = useActionState(criarPessoaBalcao, estadoInicial);
  const [inscricao, inscrever, inscrevendo] = useActionState(inscreverBalcao, estadoInicial);
  const [pessoa, setPessoa] = useState<Pessoa | null>(null);
  const [vistos, setVistos] = useState<{ busca?: EstadoFormulario; cadastro?: EstadoFormulario }>({});

  // A pessoa achada (ou criada) vale uma vez por resposta da ação; "Trocar pessoa" volta para a busca.
  if (busca !== vistos.busca) {
    setVistos((v) => ({ ...v, busca }));
    if (busca.ok && busca.valores) setPessoa(busca.valores);
  }
  if (cadastro !== vistos.cadastro) {
    setVistos((v) => ({ ...v, cadastro }));
    if (cadastro.ok && cadastro.valores) setPessoa(cadastro.valores);
  }

  const novaConta = !pessoa && (busca.valores?.novaConta === "sim" || cadastro.valores?.novaConta === "sim");
  const cpfNovo = cadastro.valores?.cpf ?? busca.valores?.cpf ?? "";
  const ec = cadastro.erros ?? {};
  const ei = inscricao.erros ?? {};
  const vi = inscricao.valores ?? {};

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Passo numero={1} titulo="Pessoa">
        {pessoa ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold">{pessoa.nomeCompleto}</p>
              <p className="text-sm text-tinta-2">
                CPF {mascararCpf(pessoa.cpf)} · nascimento {dataBr(pessoa.dataNascimento)} · {pessoa.email ? `e-mail ${pessoa.email}` : "sem e-mail"}
              </p>
            </div>
            <button type="button" className={botao("secundario", "sm")} onClick={() => setPessoa(null)}>
              Trocar pessoa
            </button>
          </div>
        ) : (
          <>
            <form action={buscar} className="flex flex-col gap-3 sm:flex-row sm:items-end" noValidate>
              <div className="flex-1">
                <Campo
                  id="balcao-cpf"
                  name="cpf"
                  rotulo="CPF da pessoa"
                  inputMode="numeric"
                  autoComplete="off"
                  defaultValue={busca.valores?.cpf ? aplicarMascaraCpf(busca.valores.cpf) : ""}
                  onChange={(e) => (e.currentTarget.value = aplicarMascaraCpf(e.currentTarget.value))}
                  erro={busca.erros?.cpf}
                />
              </div>
              <button type="submit" disabled={buscando} className={botao("principal")}>
                <Icone nome="busca" tamanho={18} /> {buscando ? "Buscando…" : "Buscar"}
              </button>
            </form>
            <Mensagem estado={busca} />
            {novaConta && (
              <form action={cadastrar} className="flex flex-col gap-4 border-t border-linha pt-4" noValidate>
                <p className="text-sm text-tinta-2">
                  Não há conta com este CPF. Preencha os dados da pessoa (ela precisa ter 18 anos ou mais). Sem e-mail, ela não recebe avisos e
                  pode criar a senha depois, se cadastrar um e-mail com a organização.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Campo id="balcao-nome" name="nomeCompleto" rotulo="Nome completo" autoComplete="off" defaultValue={cadastro.valores?.nomeCompleto} erro={ec.nomeCompleto} />
                  </div>
                  <Campo
                    id="balcao-cpf-novo"
                    name="cpf"
                    rotulo="CPF"
                    inputMode="numeric"
                    readOnly
                    defaultValue={aplicarMascaraCpf(cpfNovo)}
                    erro={ec.cpf}
                  />
                  <Campo id="balcao-nascimento" name="dataNascimento" type="date" rotulo="Data de nascimento" defaultValue={cadastro.valores?.dataNascimento} erro={ec.dataNascimento} />
                  <Campo id="balcao-email" name="email" type="email" rotulo="E-mail (opcional)" autoComplete="off" defaultValue={cadastro.valores?.email} erro={ec.email} />
                  <Campo id="balcao-telefone" name="telefone" type="tel" rotulo="Telefone (opcional)" autoComplete="off" defaultValue={cadastro.valores?.telefone} />
                </div>
                <Mensagem estado={cadastro} />
                <button type="submit" disabled={cadastrando} className={cx(botao("principal"), "self-start")}>
                  <Icone nome="mais" tamanho={18} /> {cadastrando ? "Criando…" : "Criar conta"}
                </button>
              </form>
            )}
          </>
        )}
      </Passo>

      {pessoa && (
        <Passo numero={2} titulo="Inscrição">
          <form action={inscrever} className="flex flex-col gap-4" noValidate>
            <input type="hidden" name="evento" value={evento} />
            <input type="hidden" name="usuarioId" value={pessoa.id} />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="balcao-categoria" className="rotulo">
                Categoria
              </label>
              <select
                id="balcao-categoria"
                name="categoriaId"
                className="campo"
                defaultValue={vi.categoriaId ?? ""}
                aria-invalid={ei.categoriaId ? true : undefined}
                aria-describedby={ei.categoriaId ? "balcao-categoria-erro" : undefined}
              >
                <option value="">Escolha a categoria</option>
                {grupos.map((g) => (
                  <optgroup key={g.modalidade} label={g.modalidade}>
                    {g.categorias.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.rotulo}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              {ei.categoriaId && (
                <p id="balcao-categoria-erro" className="text-sm font-semibold text-pink-profundo">
                  {ei.categoriaId}
                </p>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="balcao-camiseta" className="rotulo">
                  Camiseta
                </label>
                <select id="balcao-camiseta" name="camiseta" className="campo" defaultValue={vi.camiseta ?? ""}>
                  <option value="">Não informar</option>
                  {CAMISETAS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <Campo id="balcao-emergencia" name="emergenciaNome" rotulo="Contato de emergência" autoComplete="off" defaultValue={vi.emergenciaNome} />
              <Campo id="balcao-emergencia-tel" name="emergenciaTelefone" type="tel" rotulo="Telefone de emergência" autoComplete="off" defaultValue={vi.emergenciaTelefone} />
            </div>
            <fieldset className="flex flex-col gap-3">
              <legend className="rotulo mb-2">A pessoa declara</legend>
              {[
                { nome: "aceiteRegulamento", texto: "Que leu e aceita o regulamento da modalidade.", erro: ei.aceiteRegulamento },
                { nome: "aceiteTermo", texto: "Que aceita o termo de responsabilidade e está apta a competir.", erro: ei.aceiteTermo },
                { nome: "aceiteImagem", texto: "Que autoriza o uso da imagem na divulgação do evento (opcional)." },
              ].map((d) => (
                <div key={d.nome}>
                  <label className="flex cursor-pointer items-start gap-3 text-sm">
                    <input
                      type="checkbox"
                      name={d.nome}
                      className="mt-0.5 h-5 w-5 shrink-0 accent-turquesa-escuro"
                      aria-invalid={d.erro ? true : undefined}
                      aria-describedby={d.erro ? `balcao-${d.nome}-erro` : undefined}
                    />
                    <span>{d.texto}</span>
                  </label>
                  {d.erro && (
                    <p id={`balcao-${d.nome}-erro`} className="mt-1 text-sm font-semibold text-pink-profundo">
                      {d.erro}
                    </p>
                  )}
                </div>
              ))}
            </fieldset>
            <Mensagem estado={inscricao} />
            <button type="submit" disabled={inscrevendo} className={cx(botao("principal"), "self-start")}>
              <Icone nome="check" tamanho={18} /> {inscrevendo ? "Inscrevendo…" : "Fazer a inscrição"}
            </button>
          </form>
        </Passo>
      )}
    </div>
  );
}

/** Passo 3: envio de um documento pedido, com arquivo ou com a câmera (o navegador oferece as duas opções). */
export function EnvioDocumentoBalcao({ id, integranteId, doc }: { id: string; integranteId: string; doc: DocumentoExigido }) {
  const [estado, enviar, enviando] = useActionState(
    async (anterior: EstadoFormulario, dados: FormData) => enviarDocumentoBalcao(anterior, await prepararArquivos(dados)),
    estadoInicial,
  );
  const campo = `balcao-arquivo-${integranteId}-${doc.tipoSlug}`;
  return (
    <form action={enviar} className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="integranteId" value={integranteId} />
      <input type="hidden" name="tipoSlug" value={doc.tipoSlug} />
      <label htmlFor={campo} className="sr-only">
        Arquivo de {doc.tipo}
      </label>
      <input id={campo} name="arquivo" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="min-w-0 flex-1 text-sm" />
      <button type="submit" disabled={enviando} className={botao("principal", "sm")}>
        <Icone nome="upload" tamanho={16} /> {enviando ? "Enviando…" : "Enviar"}
      </button>
      <BotaoCamera nome="arquivo_camera" descricao={doc.tipo} desativado={enviando} />
      {estado.erro && (
        <p role="alert" className="text-xs font-semibold text-pink-profundo sm:basis-full">
          {estado.erro}
        </p>
      )}
    </form>
  );
}
