/** "102.5 kg × 8" for the big numbers: the unit small, everything else as it is. */
export function SJedinicom({ tekst }: { tekst: string }) {
  const [, broj, jedinica, ostalo] = /^([\d.]+) (kg|lbs|reps?|min|s)\b(.*)$/.exec(tekst) ?? [undefined, tekst, '', ''];
  return <>{broj}{jedinica && <small> {jedinica}</small>}{ostalo}</>;
}
