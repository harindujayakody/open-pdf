import { PDFDocument, degrees } from "@cantoo/pdf-lib";
import { rotate, type Edit } from "./pages";

self.onmessage = async ({
  data,
}: {
  data: { file: File; groups: Edit[][] };
}) => {
  try {
    const source = await PDFDocument.load(await data.file.arrayBuffer());
    for (const group of data.groups) {
      const out = await PDFDocument.create();
      const copies = await out.copyPages(
        source,
        group.map((p) => p.n - 1),
      );
      copies.forEach((page, i) => {
        const { turn, crop } = group[i];
        const angle = (page.getRotation().angle + turn + 360) % 360;
        page.setRotation(degrees(angle));
        if (crop.some(Boolean)) {
          // Undo display rotation to obtain insets in the PDF's unrotated coordinate space.
          let margins = crop;
          for (let a = angle; a > 0 && a < 360; a += 90)
            margins = rotate(margins);
          const [top, right, bottom, left] = margins.map((v) => v / 100);
          const c = page.getCropBox(),
            m = page.getMediaBox();
          const x = Math.max(c.x, m.x),
            y = Math.max(c.y, m.y);
          const w = Math.min(c.x + c.width, m.x + m.width) - x,
            h = Math.min(c.y + c.height, m.y + m.height) - y;
          if (w <= 0 || h <= 0) throw Error("Invalid page bounds");
          page.setCropBox(
            x + w * left,
            y + h * bottom,
            w * (1 - left - right),
            h * (1 - top - bottom),
          );
        }
        out.addPage(page);
      });
      const bytes = await out.save();
      self.postMessage({ bytes }, { transfer: [bytes.buffer] });
    }
  } catch {
    self.postMessage({
      error: "Cannot edit this PDF. Try an unlocked, undamaged document.",
    });
  }
};
