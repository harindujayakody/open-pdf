export async function loadPdf(file: File) {
  await import("./pdf-compat");
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdf.GlobalWorkerOptions.workerSrc = (
    await import("./pdf.worker.js?worker&url")
  ).default;
  const asset = (folder: string) =>
    new URL("/pdf-assets/" + folder + "/", document.baseURI).href;
  // Let PDF.js request only the byte ranges needed by the current page.
  const chunk = 256 * 1024;
  class FileRange extends pdf.PDFDataRangeTransport {
    stopped = false;
    override requestDataRange(begin: number, end: number) {
      file
        .slice(begin, end)
        .arrayBuffer()
        .then((bytes) => {
          if (!this.stopped) this.onDataRange(begin, new Uint8Array(bytes));
        })
        .catch(() => {
          if (!this.stopped) this.onDataRange(begin, null);
        });
    }
    override abort() {
      this.stopped = true;
    }
  }
  const input =
    file.size > 4 * 1024 * 1024
      ? {
          range: new FileRange(
            file.size,
            new Uint8Array(await file.slice(0, chunk).arrayBuffer()),
            true,
          ),
          rangeChunkSize: chunk,
          disableStream: true,
          disableAutoFetch: true,
        }
      : { data: await file.arrayBuffer() };
  return pdf.getDocument({
    ...input,
    canvasMaxAreaInBytes: 32 * 1024 * 1024,
    standardFontDataUrl: asset("standard_fonts"),
    cMapUrl: asset("cmaps"),
    wasmUrl: asset("wasm"),
    iccUrl: asset("iccs"),
  });
}
export async function verify(original: File, copy: File, signal: AbortSignal) {
  const a = await loadPdf(original);
  try {
    const b = await loadPdf(copy);
    try {
      const docs = await Promise.all([a.promise, b.promise]);
      if (docs[0].numPages !== docs[1].numPages)
        throw Error("Page count changed.");
      for (let n = 1; n <= docs[0].numPages; n++) {
        signal.throwIfAborted();
        const [left, right] = await Promise.all(
          docs.map(async (doc) => {
            const page = await doc.getPage(n);
            const text = (await page.getTextContent()).items
              .map((item) => ("str" in item ? item.str : ""))
              .join("");
            page.cleanup();
            return JSON.stringify([page.view, page.rotate, text]);
          }),
        );
        if (left !== right)
          throw Error("Text or page geometry changed. No copy was saved.");
      }
    } finally {
      await b.destroy();
    }
  } finally {
    await a.destroy();
  }
}
export async function renderImages(
  file: File,
  range: string,
  jpg: boolean,
  dpi: number,
  signal: AbortSignal,
  progress: (s: string) => void,
) {
  const task = await loadPdf(file);
  try {
    const pdf = await task.promise;
    const pages = new Set<number>();
    for (const part of (range.trim() || "1-" + pdf.numPages).split(",")) {
      const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
      const start = Number(match?.[1]),
        end = Number(match?.[2] ?? start);
      if (!(start >= 1 && start <= end && end <= pdf.numPages))
        throw Error("Choose pages between 1 and " + pdf.numPages + ".");
      for (let i = start; i <= end; i++) pages.add(i);
    }
    const base = file.name.replace(/\.pdf$/i, "");
    const output: Record<string, Uint8Array> = {};
    let size = 0;
    for (const n of pages) {
      signal.throwIfAborted();
      progress("Rendering page " + n + " of " + pdf.numPages);
      const page = await pdf.getPage(n);
      const viewport = page.getViewport({ scale: dpi / 72 });
      if (
        viewport.width * viewport.height > 16000000 ||
        Math.max(viewport.width, viewport.height) > 8192
      )
        throw Error("Page too large. Choose a lower resolution.");
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const render = page.render({ canvas, viewport, background: "white" });
      const stop = () => render.cancel();
      signal.addEventListener("abort", stop);
      try {
        await render.promise;
        const blob = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(Error("Image encoding failed."))),
            jpg ? "image/jpeg" : "image/png",
            0.92,
          ),
        );
        const name =
          "Page-" + String(n).padStart(3, "0") + (jpg ? ".jpg" : ".png");
        if (pages.size === 1)
          return new File([blob], base + " - " + name, { type: blob.type });
        size += blob.size;
        if (size > 100 * 1024 * 1024)
          throw Error("Export exceeds 100 MB. Select fewer pages.");
        output[name] = new Uint8Array(await blob.arrayBuffer());
      } finally {
        signal.removeEventListener("abort", stop);
        canvas.width = 0;
        page.cleanup();
      }
    }
    signal.throwIfAborted();
    const { zipSync } = await import("fflate");
    return new File(
      [zipSync(output, { level: 0 }).slice()],
      base + " - " + (jpg ? "JPG" : "PNG") + ".zip",
      { type: "application/zip" },
    );
  } finally {
    await task.destroy();
  }
}
