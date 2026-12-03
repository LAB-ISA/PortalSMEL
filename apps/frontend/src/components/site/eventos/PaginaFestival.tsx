import Link from "next/link";
import { ListaModalidades } from "@/components/site/ListaModalidades";
import { Icone } from "@/components/ui/Icone";
import { StatusSelo } from "@/components/ui/Selos";
import { botao } from "@/lib/estilos";
import { festival, minhasInscricoes, modalidades, participante, totaisModalidade } from "@/lib/dados";
import { botaoTopo, CabecalhoEvento } from "./CabecalhoEvento";

const passos = [
  { titulo: "Crie sua conta", texto: "Com e-mail e CPF. Você confirma pelo link que chega no e-mail." },
  { titulo: "Escolha a categoria", texto: "Veja as vagas de cada categoria. Se lotar, entre na lista de espera." },
  { titulo: "Monte sua dupla ou equipe", texto: "Convide os colegas por e-mail. Cada um aceita com o próprio login." },
  { titulo: "Envie os documentos", texto: "A organização confere e você recebe a confirmação com o QR code." },
];

/** Página do Festival de Verão no padrão do portal; a identidade do Festival fica no logo e no fio rosa do topo. */
export function PaginaFestival() {
  const abertas = modalidades.filter((m) => m.situacao === "aberta");
  const vagasLivres = abertas.reduce((s, m) => s + totaisModalidade(m).restantes, 0);
  const pendencias = minhasInscricoes.filter((i) => i.status !== "confirmada").length;

  const numeros = [
    { valor: String(abertas.length), rotulo: "modalidades com inscrição aberta" },
    { valor: String(vagasLivres), rotulo: "vagas livres agora" },
    { valor: "23", rotulo: "dias de provas em janeiro" },
    { valor: "R$ 0", rotulo: "para se inscrever" },
  ];

  return (
    <>
      <CabecalhoEvento
        evento={festival}
        acoes={
          <>
            <Link href="#modalidades" className={botaoTopo.principal}>
              Inscreva-se grátis
            </Link>
            <Link href="/minha-conta" className={botaoTopo.secundario}>
              Minhas inscrições
            </Link>
          </>
        }
      />

      <section aria-label="O Festival em números" className="border-b border-linha bg-white">
        <dl className="mx-auto grid max-w-6xl grid-cols-2 px-4 sm:px-6 md:grid-cols-4">
          {numeros.map((n, i) => (
            <div key={n.rotulo} className={`flex flex-col-reverse justify-end gap-1 py-6 ${i > 0 ? "md:border-l md:border-linha md:pl-6" : ""} ${i % 2 === 1 ? "border-l border-linha pl-6" : ""}`}>
              <dt className="text-sm text-tinta-3">{n.rotulo}</dt>
              <dd className="font-placar text-5xl font-bold leading-none text-marinho tabular-nums">{n.valor}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pt-10 sm:px-6">
        <div className="flex flex-col gap-4 rounded-md border border-linha bg-nevoa p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-marinho text-lg font-bold text-white">
              {participante.primeiroNome.charAt(0)}
            </span>
            <div className="flex flex-col gap-1">
              <span className="font-placar text-2xl font-bold leading-none text-marinho">Olá, {participante.primeiroNome}</span>
              <span className="text-sm text-tinta-2">
                Você tem {minhasInscricoes.length} inscrições no Festival, {pendencias} com algo para acompanhar.
              </span>
              <span className="mt-1 flex flex-wrap gap-1.5">
                {minhasInscricoes.slice(0, 3).map((i) => (
                  <StatusSelo key={i.id} status={i.status} />
                ))}
              </span>
            </div>
          </div>
          <Link href="/minha-conta" className={botao("secundario")}>
            Acompanhar inscrições
          </Link>
        </div>
      </section>

      <section id="modalidades" aria-labelledby="titulo-modalidades" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 py-12 sm:px-6">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-marinho pb-2">
          <h2 id="titulo-modalidades" className="text-4xl font-bold text-marinho">
            Modalidades
          </h2>
          <span className="text-sm text-tinta-3">Escolha a prova, veja as categorias e garanta sua vaga.</span>
        </div>
        <ListaModalidades modalidades={modalidades} />
      </section>

      <section aria-labelledby="titulo-como" className="bg-nevoa">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="mb-6 border-b-2 border-marinho pb-2">
            <h2 id="titulo-como" className="text-4xl font-bold text-marinho">
              Como funciona a inscrição
            </h2>
          </div>
          <ol className="grid gap-8 md:grid-cols-4 md:gap-6">
            {passos.map((p, i) => (
              <li key={p.titulo} className="flex flex-col gap-2 border-t-4 border-marinho pt-4">
                <span className="font-placar text-5xl font-bold leading-none text-azul" aria-hidden>
                  {i + 1}
                </span>
                <span className="text-lg font-bold text-marinho">{p.titulo}</span>
                <span className="text-sm text-tinta-2">{p.texto}</span>
              </li>
            ))}
          </ol>
          <div className="mt-8 flex items-start gap-3 rounded-md border border-laranja bg-laranja-claro p-4 text-sm text-laranja-profundo">
            <Icone nome="escudo" tamanho={22} className="mt-0.5 shrink-0" />
            <p>
              <strong>Menores de 18 anos</strong> participam com autorização do responsável, que recebe um link por e-mail para aprovar
              a inscrição.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
