/** Saves a file through the browser's normal download. */
export function preuzmi(sadrzaj: Blob, ime: string): void {
  const url = URL.createObjectURL(sadrzaj);
  const a = document.createElement('a');
  a.href = url;
  a.download = ime;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
