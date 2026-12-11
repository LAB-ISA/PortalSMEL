/**
 * Onde um tipo de documento é pedido, a partir do `emUso` da API: modalidades vêm como "Surf (Festival de Verão)"
 * e turmas como "Projeto · Turma". Agrupa pelo evento ou projeto, para o nome do evento não se repetir a cada modalidade.
 */
export interface GrupoUso {
  /** Evento ou projeto. */
  nome: string;
  tipo: "modalidade" | "turma";
  itens: string[];
}

export function agruparUsos(emUso: string[]): GrupoUso[] {
  const grupos = new Map<string, GrupoUso>();
  for (const uso of emUso) {
    const modalidade = /^(.+) \((.+)\)$/.exec(uso);
    const turma = modalidade ? null : /^(.+?) · (.+)$/.exec(uso);
    const [tipo, dono, item] = modalidade
      ? (["modalidade", modalidade[2], modalidade[1]] as const)
      : turma
        ? (["turma", turma[1], turma[2]] as const)
        : (["modalidade", "Outros", uso] as const);
    const chave = `${tipo}:${dono}`;
    const grupo = grupos.get(chave) ?? { nome: dono, tipo, itens: [] };
    grupo.itens.push(item);
    grupos.set(chave, grupo);
  }
  return [...grupos.values()];
}

/** "Pedido em 11 modalidades", "Pedido em 1 turma", "Pedido em 3 modalidades e 2 turmas" ou o aviso de que ninguém pede. */
export function resumoUsos(grupos: GrupoUso[]): string {
  const conta = (tipo: GrupoUso["tipo"]) => grupos.filter((g) => g.tipo === tipo).reduce((t, g) => t + g.itens.length, 0);
  const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
  const partes = [
    conta("modalidade") && plural(conta("modalidade"), "modalidade", "modalidades"),
    conta("turma") && plural(conta("turma"), "turma", "turmas"),
  ].filter(Boolean);
  return partes.length ? `Pedido em ${partes.join(" e ")}` : "Ainda não é pedido em nenhuma modalidade ou turma";
}
