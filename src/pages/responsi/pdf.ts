import html2canvas from "html2canvas-pro";
import { jsPDF } from "jspdf";

export function pdfName(course: string, title: string) {
  const clean = (text: string) =>
    text
      .replace(/[\\/:*?"<>|]/g, "-")
      .trim()
      .slice(0, 90);
  return `${clean(course)} - ${clean(title)}.pdf`;
}

export function pageEnd(
  top: number,
  limit: number,
  blocks: { top: number; bottom: number }[],
) {
  const crossing = blocks.find(
    (block) =>
      Math.floor(block.top) > top && block.top < limit && block.bottom > limit,
  );
  return crossing ? Math.floor(crossing.top) : limit;
}

export async function downloadSummary(course: string, title: string) {
  const reader = document.querySelector(".reader-article .tiptap-reader");
  if (!reader) throw new Error("Reader not ready");

  // Use a fixed paper layout even when the phone viewport is narrow.
  const paper = document.createElement("div");
  paper.className = "reader-article pdf-paper";
  paper.setAttribute("aria-hidden", "true");
  const heading = document.createElement("h1");
  heading.textContent = course + " · " + title;
  const logo = new Image();
  logo.src = "/logo-himti.png";
  logo.alt = "HIMTI";
  const header = document.createElement("header");
  header.append(logo, heading);
  const content = reader.cloneNode(true) as HTMLElement;
  paper.append(header, content);
  const images = Array.from(
    content.querySelectorAll<HTMLImageElement>("img[src]"),
  );
  for (const image of images) {
    image.loading = "eager";
    image.crossOrigin = "anonymous";
  }
  document.body.append(paper);
  try {
    await Promise.all([logo, ...images].map((image) => image.decode()));
    await document.fonts.ready;
    const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true });
    const width = pdf.internal.pageSize.getWidth() - 72;
    const ratio = width / paper.offsetWidth;
    const height = Math.floor((pdf.internal.pageSize.getHeight() - 72) / ratio);
    const origin = paper.getBoundingClientRect().top;
    const blocks = [...content.querySelectorAll(":scope > *, tr, li")].map(
      (node) => {
        const rect = node.getBoundingClientRect();
        return { top: rect.top - origin, bottom: rect.bottom - origin };
      },
    );
    // Render one page at a time to stay below mobile canvas limits.
    for (let top = 0; top < paper.scrollHeight;) {
      const end = pageEnd(
        top,
        Math.min(top + height, paper.scrollHeight),
        blocks,
      );
      const canvas = await html2canvas(paper, {
        y: top,
        height: end - top,
        width: paper.offsetWidth,
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: "#fff",
      });
      if (top) pdf.addPage();
      pdf.addImage(canvas, "JPEG", 36, 36, width, (end - top) * ratio);
      canvas.width = canvas.height = 0;
      top = end;
    }
    pdf.save(pdfName(course, title));
  } finally {
    paper.remove();
  }
}
