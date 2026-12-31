const spaceOf = (row) => (row.kind === "space" ? row.id : row.space);

/**
 * What dropping row `from` on row `over` does: Herdr's command, and whether it lands
 * after the target. Null where it can't go: Herdr keeps tabs in their space and spaces
 * on their machine, and pinned rows stay ahead of the others.
 */
export function dropAt(spaces, from, over) {
  if (!from || !over) return null;
  const move = (command, list, id, target) => {
    const at = list.findIndex((item) => item.id === id), to = list.findIndex((item) => item.id === target);
    return at < 0 || to < 0 || at === to ? null : { command, args: { id, index: to + 1 }, after: to > at };
  };
  if (from.kind === "space") {
    const target = spaceOf(over);
    const machine = (id) => spaces.find((space) => space.id === id)?.machine ?? null;
    return machine(from.id) === machine(target) ? move("space.move", spaces, from.id, target) : null;
  }
  if (from.kind !== "tab" || over.kind !== "tab" || from.space !== over.space || from.pinned !== over.pinned) return null;
  return move("tab.move", spaces.find((space) => space.id === from.space)?.tabs ?? [], from.tab, over.tab);
}

/** The row to draw the landing line on: the near edge of the space or tab it lands beside. */
export function landing(rows, from, over, after) {
  const group = rows.filter((row) => (from.kind === "space" ? spaceOf(row) === spaceOf(over) : row.tab === over.tab));
  return after ? group.at(-1) : group[0];
}
