import type { Rang } from '../lib/rang';

const STIT = 'M24 4.5 39 10v12c0 10-6.4 17.6-15 21.5C15.4 39.6 9 32 9 22V10z';
const STIT_SVJETLO = 'M24 6.6 11 11.4V22c0 8.8 5.4 15.6 13 19.2z';
const ZVIJEZDA = 'M24 14l2.6 5.6 6 .6-4.6 4 1.4 6L24 27l-5.4 3.2 1.4-6-4.6-4 6-.6z';

/** Each rank has its own shape as well as colour, so they differ without colour too. Same in both themes. */
export function RankIcon({ rang, size = 48, className }: { rang: Rang; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className={className} style={{ flex: 'none', display: 'block' }}>
      {rang === 'bronze' && (
        <>
          <path d={STIT} fill="#CD8550" stroke="#7A4523" strokeWidth="2" strokeLinejoin="round" />
          <path d={STIT_SVJETLO} fill="#F0C29C" fillOpacity="0.45" />
          <path d="M16 21h16M18 27h12" stroke="#7A4523" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
      {rang === 'silver' && (
        <>
          <path d={STIT} fill="#B9C3D0" stroke="#5B6778" strokeWidth="2" strokeLinejoin="round" />
          <path d={STIT_SVJETLO} fill="#F1F4F8" fillOpacity="0.5" />
          <path d="M16 18l8 6 8-6M16 25l8 6 8-6" fill="none" stroke="#5B6778" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {rang === 'gold' && (
        <>
          <path d={STIT} fill="#F2C230" stroke="#8F6200" strokeWidth="2" strokeLinejoin="round" />
          <path d={STIT_SVJETLO} fill="#FFF0A8" fillOpacity="0.5" />
          <path d={ZVIJEZDA} fill="#FFFBEA" stroke="#8F6200" strokeWidth="1.6" strokeLinejoin="round" />
        </>
      )}
      {rang === 'platinum' && (
        <>
          <path d="M11 12C5 12 1.5 17 2 23.5c2.2-2 4.6-2.8 8-2.8zM11 21.5c-5 .8-7.6 4.8-7 10 2-1.8 4.4-2.6 7.6-2.6zM37 12c6 0 9.5 5 9 11.5-2.2-2-4.6-2.8-8-2.8zM37 21.5c5 .8 7.6 4.8 7 10-2-1.8-4.4-2.6-7.6-2.6z" fill="#D2F6F8" stroke="#0D6971" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M24 4.5 38 9.8v12c0 9.6-6 17-14 20.7-8-3.7-14-11.1-14-20.7v-12z" fill="#66CDD6" stroke="#0D6971" strokeWidth="2" strokeLinejoin="round" />
          <path d="M24 6.6 12 11.2V22c0 8.4 5 15 12 18.4z" fill="#D2F6F8" fillOpacity="0.5" />
          <path d={ZVIJEZDA} fill="#F2FDFE" stroke="#0D6971" strokeWidth="1.6" strokeLinejoin="round" />
        </>
      )}
      {rang === 'emerald' && (
        <>
          <path d="M24 3 41 13v22L24 45 7 35V13z" fill="#2DBE7E" stroke="#0A6340" strokeWidth="2" strokeLinejoin="round" />
          <path d="M24 3 7 13v22l17 10z" fill="#A6F2CC" fillOpacity="0.35" />
          <path d="M24 12l9 5v14l-9 5-9-5V17z" fill="#A6F2CC" fillOpacity="0.45" stroke="#0A6340" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M24 3v9M41 13l-8 4M41 35l-8-4M24 45v-9M7 35l8-4M7 13l8 4" stroke="#0A6340" strokeWidth="1.3" />
        </>
      )}
      {rang === 'diamond' && (
        <>
          <path d="M13 8h22l9 12-20 25L4 20z" fill="#8B79FF" stroke="#3F2DB0" strokeWidth="2" strokeLinejoin="round" />
          <path d="M13 8l6 12H4zM24 8l-5 12h10z" fill="#E0DAFF" fillOpacity="0.55" />
          <path d="M4 20h40M13 8l6 12 5 25M35 8l-6 12-5 25M19 20l5-12 5 12" fill="none" stroke="#3F2DB0" strokeWidth="1.3" strokeLinejoin="round" />
        </>
      )}
      {rang === 'champion' && (
        <>
          <path d="M24 13 38 17.5v8.5c0 8.4-5.6 14.6-14 18.3-8.4-3.7-14-9.9-14-18.3v-8.5z" fill="#E0384F" stroke="#8E1426" strokeWidth="2" strokeLinejoin="round" />
          <path d="M24 15.1 12 19v7c0 7.2 4.6 12.6 12 16.1z" fill="#FF9DAA" fillOpacity="0.45" />
          <path d="M11.5 12.5 13.5 3l6 5 4.5-6.5L28.5 8l6-5 2 9.5z" fill="#F2C230" stroke="#8F6200" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M24 21l2 4.2 4.6.5-3.4 3 1 4.6L24 31l-4.2 2.3 1-4.6-3.4-3 4.6-.5z" fill="#FFF3F4" stroke="#8E1426" strokeWidth="1.4" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

export const BOJA_RANGA: Record<Rang, string> = {
  bronze: 'var(--bronze)',
  silver: 'var(--silver)',
  gold: 'var(--gold)',
  platinum: 'var(--platinum)',
  emerald: 'var(--emerald)',
  diamond: 'var(--diamond)',
  champion: 'var(--champion)'
};

export const ISPUNA_RANGA: Record<Rang, string> = {
  bronze: 'var(--bronze)',
  silver: 'var(--silver-fill)',
  gold: 'var(--gold-fill)',
  platinum: 'var(--platinum-fill)',
  emerald: 'var(--emerald)',
  diamond: 'var(--diamond)',
  champion: 'var(--champion)'
};
