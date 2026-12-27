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

export interface Block {
  top: number;
  bottom: number;
  /** Kept whole only when the page stays mostly full; its rows or lines can split. */
  soft?: boolean;
}

const minimumFill = 0.75;
const minimumLastPage = 0.2;

export function pageEnd(top: number, height: number, blocks: Block[]) {
  let end = top + height;
  // Moving up can land inside another block, so repeat until none is crossed.
  for (;;) {
    const crossing = blocks.find(
      (block) =>
        // One pixel of tolerance: positions are fractional, breaks are not.
        block.top < end - 1 &&
        block.bottom > end + 1 &&
        Math.floor(block.top) > top &&
        block.bottom - block.top <= height &&
        (!block.soft || block.top - top >= height * minimumFill),
    );
    if (!crossing) return end;
    end = Math.floor(crossing.top);
  }
}

export function pageBreaks(bottom: number, height: number, blocks: Block[]) {
  const ends: number[] = [];
  let top = 0;
  while (bottom - top > height) {
    top = pageEnd(top, height, blocks);
    ends.push(top);
  }
  return [...ends, bottom];
}

// Print slightly smaller when only a few lines would spill onto the last page.
export function pageLayout(bottom: number, height: number, blocks: Block[]) {
  const layouts = [1, 0.97, 0.94, 0.91].map((scale) => {
    const pageHeight = Math.floor(height / scale);
    const breaks = pageBreaks(bottom, pageHeight, blocks);
    const last = bottom - (breaks[breaks.length - 2] ?? 0);
    const even = breaks.length === 1 || last >= pageHeight * minimumLastPage;
    return { scale, breaks, even };
  });
  return layouts.find((layout) => layout.even) ?? layouts[0];
}

function measureBlocks(content: HTMLElement, origin: number): Block[] {
  const all = (selector: string) => [
    ...content.querySelectorAll<HTMLElement>(selector),
  ];
  const box = (rect: DOMRect) => ({
    top: rect.top - origin,
    bottom: rect.bottom - origin,
  });
  const whole = all("img, hr, tr, .katex, [data-type$='-math']").map((node) =>
    box(node.getBoundingClientRect()),
  );
  const soft = all("p, pre, table, blockquote").map((node) => ({
    ...box(node.getBoundingClientRect()),
    soft: true,
  }));
  // A break right before the next block would leave these alone on the page.
  const joined = all("h2, h3, tr:has(> th):first-child").flatMap((node) => {
    const next = node.nextElementSibling;
    if (!next) return [];
    const { top } = box(node.getBoundingClientRect());
    return [{ top, bottom: box(next.getBoundingClientRect()).top + 2 }];
  });
  const lines: Block[] = [];
  const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    if (walker.currentNode.parentElement?.closest(".katex")) continue;
    range.selectNodeContents(walker.currentNode);
    for (const rect of range.getClientRects()) {
      // Two pixels keep inline code backgrounds and underlines with their line.
      if (rect.width)
        lines.push({ top: rect.top - origin - 2, bottom: rect.bottom - origin + 2 });
    }
  }
  return [...whole, ...soft, ...joined, ...lines];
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
    const bottom = Math.ceil(content.getBoundingClientRect().bottom - origin);
    const { scale, breaks } = pageLayout(
      bottom,
      height,
      measureBlocks(content, origin),
    );
    const left = 36 + (width * (1 - scale)) / 2;
    let top = 0;
    // Render one page at a time to stay below mobile canvas limits.
    for (const end of breaks) {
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
      pdf.addImage(canvas, "JPEG", left, 36, width * scale, (end - top) * ratio * scale);
      canvas.width = canvas.height = 0;
      top = end;
    }
    pdf.save(pdfName(course, title));
  } finally {
    paper.remove();
  }
}
