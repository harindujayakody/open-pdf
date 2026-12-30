import {
  PDFDocument,
  PDFRawStream,
  PDFName,
  PDFDict,
  PDFArray,
  PDFRef,
  PDFNumber,
} from "@cantoo/pdf-lib";
import { zlibSync } from "fflate";
import { orientation } from "exifr";

const key = PDFName.of;
async function images(files: File[]) {
  const doc = await PDFDocument.create();
  for (const [i, file] of files.entries()) {
    self.postMessage({
      progress: "Adding image " + (i + 1) + " of " + files.length,
    });
    let bytes = await file.arrayBuffer();
    const jpg = new Uint8Array(bytes)[0] === 255;
    if (((await orientation(bytes).catch(() => 1)) ?? 1) > 1) {
      const bitmap = await createImageBitmap(file);
      try {
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
        bytes = await (
          await canvas.convertToBlob({
            type: jpg ? "image/jpeg" : "image/png",
            quality: 0.97,
          })
        ).arrayBuffer();
      } finally {
        bitmap.close();
      }
    }
    const image = jpg ? await doc.embedJpg(bytes) : await doc.embedPng(bytes);
    const scale = Math.min(0.75, 14400 / Math.max(image.width, image.height));
    const size = image.scale(scale);
    doc.addPage([size.width, size.height]).drawImage(image, size);
  }
  return doc.save();
}
async function recompress(s: PDFRawStream, quality: number) {
  const d = s.dict;
  if (
    !quality ||
    String(d.get(key("ColorSpace"))) !== "/DeviceRGB" ||
    ["Decode", "DecodeParms", "SMask", "Mask", "ImageMask"].some((k) =>
      d.has(key(k)),
    )
  )
    return;
  const w = Number(d.get(key("Width"))),
    h = Number(d.get(key("Height")));
  if (!(w * h <= 16000000) || s.contents.length < 8192) return;
  try {
    const bitmap = await createImageBitmap(
      new Blob([s.contents.slice()], { type: "image/jpeg" }),
      { imageOrientation: "none" },
    );
    try {
      if (bitmap.width !== w || bitmap.height !== h) return;
      const canvas = new OffscreenCanvas(w, h);
      canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
      const blob = await canvas.convertToBlob({ type: "image/jpeg", quality });
      if (blob.type === "image/jpeg" && blob.size < s.contents.length)
        s.updateContents(new Uint8Array(await blob.arrayBuffer()));
    } finally {
      bitmap.close();
    }
  } catch {
    /* Unsupported JPEGs remain untouched. */
  }
}
async function inspect(file: File, compress: boolean, quality: number) {
  const doc = await PDFDocument.load(await file.arrayBuffer(), {
    updateMetadata: false,
  });
  const objects = doc.context.enumerateIndirectObjects();
  const fonts = new Set<string>(),
    contents = new Set<string>();
  for (const [, obj] of objects) {
    if (!(obj instanceof PDFDict)) continue;
    if (compress && String(obj.get(key("Type"))) === "/Sig")
      throw Error("Signed PDF");
    for (const name of ["FontFile", "FontFile2", "FontFile3", "ToUnicode"]) {
      const ref = obj.get(key(name));
      if (ref instanceof PDFRef) fonts.add(ref.toString());
    }
    if (String(obj.get(key("Type"))) === "/Page") {
      const raw = obj.get(key("Contents"));
      const arr = doc.context.lookup(raw);
      for (const ref of arr instanceof PDFArray ? arr.asArray() : [raw])
        if (ref instanceof PDFRef) contents.add(ref.toString());
    }
  }
  const sizes = {
    Images: 0,
    "Embedded fonts": 0,
    "Page content": 0,
    "PDF structures": 0,
    "Other streams": 0,
    "Remaining bytes": 0,
  };
  for (const [ref, s] of objects) {
    if (!(s instanceof PDFRawStream)) continue;
    const subtype = String(s.dict.get(key("Subtype"))),
      type = String(s.dict.get(key("Type")));
    const category =
      subtype === "/Image"
        ? "Images"
        : fonts.has(ref.toString())
          ? "Embedded fonts"
          : contents.has(ref.toString()) || subtype === "/Form"
            ? "Page content"
            : ["/ObjStm", "/XRef"].includes(type)
              ? "PDF structures"
              : "Other streams";
    sizes[category] += s.contents.length;
    if (!compress) continue;
    if (
      category === "Images" &&
      String(s.dict.get(key("Filter"))) === "/DCTDecode"
    )
      await recompress(s, quality);
    if (
      !s.dict.has(key("Filter")) &&
      !s.dict.has(key("DecodeParms")) &&
      !s.dict.has(key("F")) &&
      ["Embedded fonts", "Page content", "Images"].includes(category) &&
      s.contents.length > 128
    ) {
      const packed = zlibSync(s.contents, { level: 9 });
      if (packed.length + 32 < s.contents.length) {
        s.updateContents(packed);
        s.dict.set(key("Filter"), key("FlateDecode"));
      }
    }
  }
  sizes["Remaining bytes"] = Math.max(
    0,
    file.size - Object.values(sizes).reduce((a, b) => a + b, 0),
  );
  self.postMessage({ sizes, count: doc.getPageCount() });
  if (compress) return doc.save({ useObjectStreams: true });
}
self.onmessage = async ({ data: { files, tool, quality } }) => {
  try {
    const bytes =
      tool === "Images to PDF"
        ? await images(files)
        : await inspect(files[0], tool === "Compress PDF", quality);
    self.postMessage(
      { done: true, bytes },
      { transfer: bytes ? [bytes.buffer] : [] },
    );
  } catch (e) {
    self.postMessage({
      error:
        (e as Error).message === "Signed PDF"
          ? "Compression skipped to protect digital signatures."
          : "Could not process this file. Check the format and password protection.",
    });
  }
};
