import { PDFDocument, degrees, rgb } from "@cantoo/pdf-lib";
self.onmessage = async ({ data: { files, action, name, count, pages } }) => {
  try {
    const out = await PDFDocument.create();
    if (name) {
      for (let i = 1; i <= count; i++) {
        const p = out.addPage([600, 800]);
        p.drawRectangle({
          x: 0,
          y: 610,
          width: 600,
          height: 190,
          color: rgb(0.12, 0.33, 0.12),
        });
        p.drawText(name.replace(".pdf", ""), {
          x: 40,
          y: 680,
          size: 32,
          color: rgb(1, 1, 1),
        });
        p.drawText(
          "OPENPDF    /    SAMPLE DOCUMENT                                     " +
            i +
            " of " +
            count,
          { x: 40, y: 750, size: 13, color: rgb(1, 1, 1) },
        );
        p.drawText(["Overview", "Key figures", "Next steps"][i - 1], {
          x: 40,
          y: 540,
          size: 24,
        });
        [120, 245, 165, 290, 230, 345, 300].forEach((h, j) =>
          p.drawRectangle({
            x: 40 + j * 74,
            y: 100,
            width: 58,
            height: h * (1 - i * 0.09),
            color: rgb(0.24 + j * 0.055, 0.55 + j * 0.045, 0.24 + j * 0.055),
          }),
        );
      }
    } else
      for (const file of files) {
        const doc = await PDFDocument.load(await file.arrayBuffer());
        let ids = doc.getPageIndices();
        if (action === "Extract pages" || action === "Delete pages") {
          const selected = pages.split(",").map((x: string) => Number(x) - 1);
          if (selected.some((x: number) => !ids.includes(x)))
            throw Error("Enter valid page numbers separated by commas.");
          ids =
            action === "Extract pages"
              ? selected
              : ids.filter((x) => !selected.includes(x));
          if (!ids.length) throw Error("Keep at least one page.");
        }
        if (action === "Reverse PDF") ids.reverse();
        for (const page of await out.copyPages(doc, ids)) {
          if (action === "Rotate PDF")
            page.setRotation(degrees((page.getRotation().angle + 90) % 360));
          out.addPage(page);
        }
      }
    const bytes = await out.save();
    self.postMessage({ bytes }, { transfer: [bytes.buffer] });
  } catch (e) {
    self.postMessage({ error: (e as Error).message });
  }
};
