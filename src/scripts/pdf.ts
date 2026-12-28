// Draws PDFs onto canvases with PDF.js, one page at a time as each scrolls into view.
import type { PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

let lib: Promise<typeof import('pdfjs-dist')> | undefined;
const docs = new Map<string, Promise<PDFDocumentProxy>>();
const load = (url: string) => {
  lib ??= import('pdfjs-dist/legacy/build/pdf.mjs').then((m: any) => { m.GlobalWorkerOptions.workerSrc = workerUrl; return m; });
  if (!docs.has(url)) {
    const p = lib.then((m) => m.getDocument({ url }).promise);
    p.catch(() => docs.delete(url));
    docs.set(url, p);
  }
  return docs.get(url)!;
};

/** Fill a scrolling box with the PDF. Returns a function that stops further drawing. */
export async function renderPdf(box: HTMLElement, url: string, width = box.clientWidth) {
  let live = true, io: IntersectionObserver | undefined;
  const stop = () => { live = false; io?.disconnect(); };
  try {
    const doc = await load(url);
    const first = (await doc.getPage(1)).getViewport({ scale: 1 });
    if (!live) return stop;
    const pages = Array.from({ length: doc.numPages }, (_, i) => {
      const c = document.createElement('canvas');
      c.dataset.page = String(i + 1);
      c.style.aspectRatio = `${first.width} / ${first.height}`;
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Page ${i + 1} of ${doc.numPages}`);
      return c;
    });
    box.replaceChildren(...pages);
    io = new IntersectionObserver((es) => es.forEach(async (e) => {
      if (!e.isIntersecting) return;
      const c = e.target as HTMLCanvasElement; io!.unobserve(c);
      const page = await doc.getPage(+c.dataset.page!);
      const base = page.getViewport({ scale: 1 });
      const scale = (width / base.width) * Math.min(devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale });
      c.width = viewport.width; c.height = viewport.height; c.style.aspectRatio = `${base.width} / ${base.height}`;
      if (live) await page.render({ canvas: c, viewport }).promise;
      c.dataset.done = '1';
    }), { root: box, rootMargin: '400px' });
    pages.forEach((c) => io!.observe(c));
  } catch (err) {
    console.error(err);
    const p = document.createElement('p'); p.className = 'status';
    p.textContent = 'The preview could not load. Use the PDF link instead.';
    box.replaceChildren(p);
  }
  return stop;
}
