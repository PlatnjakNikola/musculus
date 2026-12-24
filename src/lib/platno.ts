let graficka: boolean | null = null;

/**
 * Whether what is drawn on a canvas kept by the graphics card really gets there. On some Androids with an old Chrome it
 * doesn't, without any error: the figures were empty. Tried once, on a canvas big enough for the graphics card.
 */
function grafickaCrta(): boolean {
  if (graficka !== null) return graficka;
  try {
    const p = document.createElement('canvas');
    p.width = p.height = 300;
    const c = p.getContext('2d')!;
    c.fillStyle = '#000';
    c.beginPath();
    c.arc(150, 150, 120, 0, 7);
    c.fill();
    graficka = c.getImageData(150, 150, 1, 1).data[3] > 0;
  } catch {
    graficka = true;
  }
  return graficka;
}

/** The canvas to draw on: with the processor when the graphics card fails, or when `malo` is so small that it's the lighter way. */
export const kontekst2d = (el: HTMLCanvasElement, malo = false): CanvasRenderingContext2D | null =>
  el.getContext('2d', malo || !grafickaCrta() ? { willReadFrequently: true } : undefined);
