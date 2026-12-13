// pdf.js is loaded on first use, so notes without PDFs never download it.
let pdfjs = null;

export async function loadPdf(url) {
  if (!pdfjs) {
    const [lib, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
    lib.GlobalWorkerOptions.workerSrc = worker.default;
    pdfjs = lib;
  }
  return pdfjs.getDocument({ url, isEvalSupported: false }).promise;
}

// Height / width of every page (at most `limit`), read once so the viewer can lay pages out
// at any zoom before they are drawn. Reading a page's size doesn't render it, so this is quick.
export async function pageRatios(pdf, limit = 200) {
  const n = Math.min(pdf.numPages, limit);
  return Promise.all(
    Array.from({ length: n }, (_, i) =>
      pdf.getPage(i + 1).then((p) => {
        const v = p.getViewport({ scale: 1 });
        return v.height / v.width;
      }),
    ),
  );
}
