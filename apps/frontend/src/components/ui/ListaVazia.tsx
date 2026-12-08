/** Estado vazio das listas do site: nunca uma seção em branco quando ainda não há nada cadastrado. */
export function ListaVazia({ titulo, texto }: { titulo: string; texto?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-md border border-linha bg-white p-6">
      <p className="font-semibold text-marinho">{titulo}</p>
      {texto && <p className="text-sm text-tinta-2">{texto}</p>}
    </div>
  );
}
