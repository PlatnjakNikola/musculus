import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { kontekst2d } from './platno';
import { RankSvg, SJAJ_RANGA } from '../components/RankIcon';
import { spremiDatoteku } from './datoteka';
import type { Rang } from './rang';

export interface PodaciKartice {
  rang?: Rang;
  naslov: string; // "Gold III" or "77.5 kg × 8"
  podnaslov: string; // "Push" or "Bench press"
  detalj: string; // "Bench press 77.5 kg × 8"
}

function slika(svg: string): Promise<HTMLImageElement> {
  return new Promise((ok, greska) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => greska(new Error('The rank emblem failed to load'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

/** 1080 × 1920 story image. Never shows bodyweight. */
export async function napraviKarticu(k: PodaciKartice): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1920;
  const g = kontekst2d(c)!;
  // Canvas only uses a web font that is already loaded, so load the ones the card needs first.
  await Promise.all(['700 128px "Space Grotesk"', '700 44px Inter', '600 56px Inter', '500 44px Inter', '400 56px Anton'].map((f) => document.fonts?.load(f).catch(() => null)));

  // Ink, ember and bone, like the app.
  g.fillStyle = '#0B0A09';
  g.fillRect(0, 0, 1080, 1920);
  g.fillStyle = 'rgba(255,106,51,0.14)';
  g.beginPath(); g.arc(540, 820, 420, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(233,190,74,0.5)'; g.lineWidth = 6;
  g.beginPath(); g.arc(540, 820, 330, 0, Math.PI * 2); g.stroke();

  if (k.rang) {
    // The rank's glow behind its emblem, as in the app.
    const sjaj = g.createRadialGradient(540, 820, 40, 540, 820, 360);
    sjaj.addColorStop(0, SJAJ_RANGA[k.rang] + 'aa');
    sjaj.addColorStop(1, SJAJ_RANGA[k.rang] + '00');
    g.fillStyle = sjaj;
    g.beginPath(); g.arc(540, 820, 360, 0, Math.PI * 2); g.fill();
    const svg = renderToStaticMarkup(createElement(RankSvg, { rang: k.rang, detalji: true }))
      .replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"').replace('width="100%" height="100%"', 'width="560" height="560"');
    g.drawImage(await slika(svg), 260, 540, 560, 560);
  } else {
    g.fillStyle = '#FF6A33';
    g.font = '700 260px "Space Grotesk", sans-serif';
    g.textAlign = 'center';
    g.fillText('PR', 540, 910);
  }

  g.textAlign = 'center';
  g.fillStyle = '#FF6A33';
  g.font = '700 44px Inter, sans-serif';
  g.fillText(k.rang ? 'NEW RANK' : 'NEW PR', 540, 1320);
  g.fillStyle = '#F2EEE6';
  // Long texts ("Close-Grip Bench Press (Smith Machine)") shrink until they fit the card.
  const napisi = (tekst: string, y: number, debljina: number, velicina: number, pismo: string) => {
    do {
      g.font = `${debljina} ${velicina}px ${pismo}, sans-serif`;
      velicina -= 2;
    } while (g.measureText(tekst).width > 960 && velicina > 20);
    g.fillText(tekst, 540, y);
  };
  napisi(k.naslov, 1460, 700, 128, '"Space Grotesk"');
  napisi(k.podnaslov, 1550, 600, 56, 'Inter');
  g.fillStyle = '#A89E91';
  napisi(k.detalj, 1630, 500, 44, 'Inter');
  g.fillStyle = '#F2EEE6';
  g.font = '400 56px Anton, "Space Grotesk", sans-serif';
  // Spaced capitals like the wordmark, where the browser can space canvas text.
  if ('letterSpacing' in g) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '12px';
  g.fillText('MUSCULUS', 540, 1800);

  return new Promise((ok, greska) => c.toBlob((b) => (b ? ok(b) : greska(new Error('The image could not be created'))), 'image/png'));
}

/** Share the card through the phone's share sheet, or download it. */
export async function podijeli(k: PodaciKartice): Promise<void> {
  await spremiDatoteku(await napraviKarticu(k), 'musculus.png');
}
