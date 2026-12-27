import { describe, expect, it } from "vitest";
import { pageBreaks, pageEnd, pageLayout, pdfName, type Block } from "./pdf";

// Stacks blocks from top to bottom, 10px apart.
function stack(...heights: number[]): Block[] {
  let top = 0;
  return heights.map((height) => {
    const block = { top, bottom: top + height };
    top += height + 10;
    return block;
  });
}

describe("summary PDF", () => {
  it("keeps course and title in a portable filename", () => {
    expect(pdfName("CS/101", "Loops: practice")).toBe(
      "CS-101 - Loops- practice.pdf",
    );
  });

  it("fills the page when nothing crosses its end", () => {
    expect(pageEnd(0, 100, [{ top: 0, bottom: 95 }])).toBe(100);
  });

  it("moves a crossing row, image or formula to the next page", () => {
    expect(pageEnd(0, 100, [{ top: 30.5, bottom: 120 }])).toBe(30);
  });

  it("breaks a long list between its items instead of moving the whole list", () => {
    const items = stack(20, 20, 20, 20, 20);
    expect(pageEnd(0, 100, items)).toBe(90);
  });

  it("does not treat touching table rows as crossed", () => {
    const rows = [
      { top: 0, bottom: 40.4 },
      { top: 40.4, bottom: 80.8 },
      { top: 80.8, bottom: 121.2 },
    ];
    expect(pageEnd(0, 100, rows)).toBe(80);
  });

  it("moves a heading together with the block below it", () => {
    const image = { top: 80, bottom: 150 };
    const heading = { top: 60, bottom: image.top + 2 };
    const headingAbove = { top: 45, bottom: heading.top + 2 };
    expect(pageEnd(0, 100, [image, heading])).toBe(60);
    expect(pageEnd(0, 100, [headingAbove, heading, image])).toBe(45);
  });

  it("keeps code whole on a mostly full page and splits it between lines otherwise", () => {
    const code = (top: number): Block[] => [
      { top, bottom: top + 80, soft: true },
      ...Array.from({ length: 8 }, (_, line) => ({
        top: top + line * 10 + 1,
        bottom: top + line * 10 + 9,
      })),
    ];
    expect(pageEnd(0, 100, code(80))).toBe(80);
    expect(pageEnd(0, 105, code(30))).toBe(101);
  });

  it("splits a block taller than a page between its lines", () => {
    const lines = Array.from({ length: 30 }, (_, line) => ({
      top: line * 11,
      bottom: line * 11 + 9,
    }));
    const breaks = pageBreaks(328, 100, [{ top: 0, bottom: 328 }, ...lines]);
    expect(breaks).toEqual([100, 198, 298, 328]);
  });

  it("always advances past a block that starts the page", () => {
    expect(pageEnd(80, 100, [{ top: 80.5, bottom: 250 }])).toBe(180);
  });

  it("puts a summary that fits on exactly one page", () => {
    expect(pageBreaks(100, 100, stack(45, 45))).toEqual([100]);
  });

  it("prints smaller instead of leaving a few lines on the last page", () => {
    const paragraphs = stack(...Array(21).fill(90));
    expect(pageBreaks(2090, 1000, paragraphs)).toEqual([1000, 2000, 2090]);
    const { scale, breaks } = pageLayout(2090, 1000, paragraphs);
    expect(scale).toBe(0.91);
    expect(breaks).toHaveLength(2);
  });

  it("keeps the normal size when the last page has enough content", () => {
    expect(pageLayout(1500, 1000, stack(...Array(15).fill(90))).scale).toBe(1);
  });
});
