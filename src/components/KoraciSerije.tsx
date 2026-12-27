export interface Korak { kljuc: string; broj: string; naziv: string; radi: () => void }

/** What the set being logged is made of, over the number pad and the rating: 62.5 kg, 8 reps, how hard. A tap goes to that number. */
export function KoraciSerije({ koraci, sada, miruje }: { koraci: Korak[]; sada: string; miruje?: boolean }) {
  return (
    <div className="koraci" onMouseDown={(e) => e.preventDefault()}>
      {koraci.map((k) => (
        <button key={k.kljuc} type="button" aria-current={k.kljuc === sada ? 'step' : undefined} disabled={miruje} onClick={k.radi}>{k.broj && <><b>{k.broj}</b> </>}{k.naziv}</button>
      ))}
    </div>
  );
}
