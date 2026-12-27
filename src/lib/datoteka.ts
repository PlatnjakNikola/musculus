/**
 * A text file as text, whatever it was saved in. Excel on a Croatian Windows saves CSV as Windows-1250 and "Unicode text"
 * as UTF-16; read as UTF-8, those lose č, š and ž, or everything.
 */
export async function procitajTekst(f: Blob): Promise<string> {
  const b = new Uint8Array(await f.arrayBuffer());
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    return new TextDecoder('windows-1250').decode(b);
  }
}

/**
 * Saves a file the user keeps. On a phone it opens the share sheet (save to Files or Drive, send to yourself),
 * elsewhere, or when asked to (`preuzmi`), it downloads. False only when the user closed the share sheet without choosing anything.
 */
export async function spremiDatoteku(sadrzaj: Blob, ime: string, preuzmi = false): Promise<boolean> {
  const datoteka = new File([sadrzaj], ime, { type: sadrzaj.type });
  if (!preuzmi && matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [datoteka] })) {
    try {
      await navigator.share({ files: [datoteka] });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
      // Sharing failed for another reason, so download instead.
    }
  }
  const url = URL.createObjectURL(sadrzaj);
  const a = document.createElement('a');
  a.href = url;
  a.download = ime;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return true;
}
