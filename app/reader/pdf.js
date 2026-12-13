// Load the parser in-process. No Blob workers, remote fonts or CDN URLs are needed.
import { getDocument } from "pdfjs-dist/build/pdf.mjs";
import { WorkerMessageHandler } from "pdfjs-dist/build/pdf.worker.mjs";

export async function firstPage(file, makeCanvas) {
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
    const page = await (await task.promise).getPage(1);
    const box = page.getViewport({ scale: 1 });
    const canvas = makeCanvas(box.width, box.height, true);
    const viewport = page.getViewport({ scale: canvas.width / box.width });
    await page.render({ canvas, viewport, annotationMode: 0 }).promise;
    return canvas;
  } finally {
    await task.destroy();
  }
}
