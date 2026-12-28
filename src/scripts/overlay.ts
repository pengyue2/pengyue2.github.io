/** Close button, Esc (built in) and click-outside for a full-screen <dialog>. */
export function closable(d: HTMLDialogElement) {
  d.querySelector('.x')?.addEventListener('click', () => d.close());
  d.addEventListener('click', (e) => { if (e.target === d || (e.target as HTMLElement).dataset.dismiss !== undefined) d.close(); });
}
