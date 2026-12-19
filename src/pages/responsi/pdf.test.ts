import { describe, expect, it } from "vitest";
import { pageEnd, pdfName } from "./pdf";

describe("summary PDF", () => {
  it("keeps course and title in a portable filename", () => {
    expect(pdfName("CS/101", "Loops: practice")).toBe(
      "CS-101 - Loops- practice.pdf",
    );
  });

  it("moves a crossing block to the next page and advances through oversized blocks", () => {
    expect(pageEnd(0, 100, [{ top: 80.5, bottom: 120 }])).toBe(80);
    expect(pageEnd(80, 180, [{ top: 80.5, bottom: 250 }])).toBe(180);
  });
});
