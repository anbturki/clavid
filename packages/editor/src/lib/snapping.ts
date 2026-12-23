/** The shift that puts one of `edges` on the nearest line within `reach`, and that line. */
export const snapTo = (edges: readonly number[], lines: readonly number[], reach: number) => {
  const near = edges
    .flatMap((edge) => lines.map((line) => ({ by: line - edge, line })))
    .filter(({ by }) => Math.abs(by) <= reach);
  return near.reduce<{ by: number; line: number } | undefined>(
    (best, each) => (best && Math.abs(best.by) <= Math.abs(each.by) ? best : each),
    undefined,
  );
};
