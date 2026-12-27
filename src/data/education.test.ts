import { describe, expect, it } from "vitest";
import { courseIconNames, resolveCourseBadge, resolveCourseIcon } from "./education";
import { events, summaries } from "../test/fixtures/education";

describe("automatic course icons", () => {
  it.each([
    ["Database Systems", "CS101", "Database"],
    ["BASIS DATA", "CS102", "Database"],
    ["Calculus", "CS103", "Sigma"],
    ["Aljabar Linear", "CS104", "Sigma"],
    ["Pemrograman Berorientasi Objek", "CS105", "CodeXml"],
    ["Algorithm & Programming", "CS106", "CodeXml"],
    ["Jaringan Komputer", "CS107", "Network"],
    ["Distributed Systems", "CS108", "Network"],
    ["Sistem Operasi", "CS109", "Terminal"],
    ["Computer Architecture", "CS110", "Cpu"],
    ["Web Programming", "DB", "CodeXml"],
    ["Unknown course", "dbms", "Database"],
    ["Unknown course", "CALC", "Sigma"],
    ["Unknown course", "ALGO", "CodeXml"],
    ["Unknown course", "OS", "Terminal"],
    ["Computer-Networks", "CS111", "Network"],
    ["Jaringan   Komputer", "CS112", "Network"],
    ["History", "HIST", "BookOpen"],
    ["Personal Development", "PERSONAL", "BookOpen"],
  ])("infers %s / %s as %s without an override", (name, code, icon) => {
    expect(resolveCourseIcon({ name, code })).toBe(icon);
  });

  it("supports all 30 curated Lucide icons and falls back to Auto on null or unknown", () => {
    expect(courseIconNames).toHaveLength(30);
    for (const icon of courseIconNames) {
      expect(resolveCourseIcon({ name: "Database", code: "DB", icon })).toBe(icon);
    }
    expect(resolveCourseIcon({ name: "Database", code: "DB", icon: null })).toBe("Database");
    expect(resolveCourseIcon({ name: "Database", code: "DB", icon: "unrecognized" })).toBe("Database");
  });
});

describe("course content badges", () => {
  it("resolves Lecturer video, Study club, Notes only, and null", () => {
    expect(
      resolveCourseBadge("algorithm", {
        summaries,
        events,
        videos: [
          {
            id: "v1",
            title: "DP Walkthrough",
            courseId: "algorithm",
            tutor: "Dr. Budi",
            youtubeVideoId: "abcdefghijk",
            youtubeUrl: "https://youtu.be/abcdefghijk",
          },
        ],
      }),
    ).toBe("Lecturer video");

    expect(
      resolveCourseBadge("database", {
        summaries,
        events: [{ ...events[1], lecturer: "Prof. Sari", recordingUrl: "https://youtu.be/abcdefghijk" }],
        videos: [],
      }),
    ).toBe("Lecturer video");

    // A lecturer alone does not mean that a recording exists.
    expect(
      resolveCourseBadge("database", {
        summaries,
        events: [{ ...events[1], lecturer: "Prof. Sari" }],
        videos: [],
      }),
    ).toBe("Study club");

    expect(resolveCourseBadge("algorithm", { summaries, events, videos: [] })).toBe("Study club");
    expect(resolveCourseBadge("calculus", { summaries, events, videos: [] })).toBe("Notes only");
    expect(resolveCourseBadge("networks", { summaries, events, videos: [] })).toBeNull();
  });
});
