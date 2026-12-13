// Load the parser in-process. No Blob workers, remote fonts or CDN URLs are needed.
import { getDocument } from "pdfjs-dist/build/pdf.mjs";
import { WorkerMessageHandler } from "pdfjs-dist/build/pdf.worker.mjs";

export async function firstPage(file, makeCanvas, pageNo = 1) {
  globalThis.pdfjsWorker = { WorkerMessageHandler };
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    useWasm: false,
    useWorkerFetch: false,
    isEvalSupported: false,
    maxImageSize: 24000000,
    stopAtErrors: true,
  });
  try {
    const pdf = await task.promise;
    const page = await pdf.getPage(pageNo);
    const box = page.getViewport({ scale: 1 });
    const canvas = makeCanvas(box.width, box.height, true);
    canvas.pageCount = pdf.numPages;
    const viewport = page.getViewport({ scale: canvas.width / box.width });
    await page.render({ canvas, viewport, annotationMode: 0 }).promise;
    const content = await page.getTextContent();
    canvas.words = content.items.flatMap((item) => {
      if (!item.str) return [];
      const [x, z] = viewport.convertToViewportPoint(
        item.transform[4],
        item.transform[5],
      );
      return item.str
        .split(/\s+/)
        .map((text) => ({
          text,
          line: item.str,
          x: x + (item.width * viewport.scale) / 2,
          z: z - (item.height * viewport.scale) / 2,
          vector: true,
          score: 100,
        }));
    });
    return canvas;
  } finally {
    await task.destroy();
  }
}
