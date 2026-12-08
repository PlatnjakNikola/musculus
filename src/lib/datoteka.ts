/**
 * Saves a file the user keeps. On a phone it opens the share sheet (save to Files or Drive, send to yourself),
 * elsewhere it downloads. False only when the user closed the share sheet without choosing anything.
 */
export async function spremiDatoteku(sadrzaj: Blob, ime: string): Promise<boolean> {
  const datoteka = new File([sadrzaj], ime, { type: sadrzaj.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [datoteka] })) {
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
