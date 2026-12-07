import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RankIcon } from '../components/RankIcon';
import { preuzmi } from './preuzmi';
import type { Rang } from './rang';

export interface PodaciKartice {
  rang?: Rang;
  naslov: string; // "Gold III" or "Novi rekord"
  podnaslov: string; // "Potisak" or "Bench press"
  detalj: string; // "Bench 77,5 kg × 8"
}

function slika(svg: string): Promise<HTMLImageElement> {
  return new Promise((ok, greska) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => greska(new Error('Ikona ranga se nije učitala'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

/** 1080 × 1920 story image. Never shows bodyweight. */
export async function napraviKarticu(k: PodaciKartice): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1920;
  const g = c.getContext('2d')!;
  // Canvas only uses a web font that is already loaded, so load the ones the card needs first.
  await Promise.all(['700 128px "Space Grotesk"', '700 44px Inter', '600 56px Inter', '500 44px Inter'].map((f) => document.fonts?.load(f).catch(() => null)));

  g.fillStyle = '#0B1220';
  g.fillRect(0, 0, 1080, 1920);
  g.fillStyle = 'rgba(91,149,255,0.16)';
  g.beginPath(); g.arc(540, 820, 420, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(233,190,74,0.5)'; g.lineWidth = 6;
  g.beginPath(); g.arc(540, 820, 330, 0, Math.PI * 2); g.stroke();

  if (k.rang) {
    const svg = renderToStaticMarkup(createElement(RankIcon, { rang: k.rang, size: 520 })).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    g.drawImage(await slika(svg), 280, 560, 520, 520);
  } else {
    g.fillStyle = '#FFB35C';
    g.font = '700 260px "Space Grotesk", sans-serif';
    g.textAlign = 'center';
    g.fillText('PR', 540, 910);
  }

  g.textAlign = 'center';
  g.fillStyle = '#FFB35C';
  g.font = '700 44px Inter, sans-serif';
  g.fillText(k.rang ? 'NOVI RANG' : 'NOVI REKORD', 540, 1320);
  g.fillStyle = '#FFFFFF';
  // Long titles ("102,5 kg × 10") shrink until they fit the card.
  let velicina = 128;
  g.font = `700 ${velicina}px "Space Grotesk", sans-serif`;
  while (g.measureText(k.naslov).width > 960 && velicina > 64) {
    velicina -= 8;
    g.font = `700 ${velicina}px "Space Grotesk", sans-serif`;
  }
  g.fillText(k.naslov, 540, 1460);
  g.font = '600 56px Inter, sans-serif';
  g.fillText(k.podnaslov, 540, 1550);
  g.fillStyle = '#93A3BD';
  g.font = '500 44px Inter, sans-serif';
  g.fillText(k.detalj, 540, 1630);
  g.fillStyle = '#5B95FF';
  g.font = '700 52px "Space Grotesk", sans-serif';
  g.fillText('Rangiraj', 540, 1800);

  return new Promise((ok, greska) => c.toBlob((b) => (b ? ok(b) : greska(new Error('Slika se nije napravila'))), 'image/png'));
}

/** Share through the phone's share sheet; download when sharing files is not supported. */
export async function podijeli(k: PodaciKartice): Promise<void> {
  const blob = await napraviKarticu(k);
  const datoteka = new File([blob], 'rangiraj.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [datoteka] })) {
    try {
      await navigator.share({ files: [datoteka], title: 'Rangiraj' });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  preuzmi(blob, 'rangiraj.png');
}
