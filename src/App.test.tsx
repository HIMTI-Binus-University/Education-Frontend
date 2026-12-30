import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it, expect } from "vitest";
import App from "./App";
import {
  courses,
  events,
  summaries,
} from "./test/fixtures/education";
import type { Announcement, CourseVideo } from "./data/education";
import { findSummaries, youtubeEmbedUrl, safeExternalUrl } from "./data/education";
import { eventDay } from "./utils/date";
import { educationKey, summaryKey } from "./api/education/queries";

const hourMs = 60 * 60 * 1000;

function mount(
  path = "/",
  data: {
    courses: typeof courses;
    events: typeof events;
    summaries: typeof summaries;
    videos?: CourseVideo[];
    regions?: { id: string; name: string }[];
    announcement?: Announcement | null;
  } = { courses, events, summaries, videos: [], announcement: null },
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData(educationKey, {
    regions: [],
    videos: [],
    announcement: null,
    ...data,
  });
  data.summaries.forEach(summary => client.setQueryData(summaryKey(summary.id), summary));
  const readerId = path.match(/^\/responsi\/([^/?]+)/)?.[1];
  if (readerId && !data.summaries.some(summary => summary.id === readerId)) client.setQueryData(summaryKey(readerId), null);
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("public Education Site", () => {
  it("filters by the displayed badge and combines content type with search", async () => {
    const user = userEvent.setup();
    mount("/courses", {
      courses, summaries, events,
      videos: [{ id: "intro", title: "Intro", courseId: "algorithm", tutor: "Andi", youtubeVideoId: "abcdefghijk", youtubeUrl: "https://youtu.be/abcdefghijk" }],
    });
    const filter = await screen.findByRole("combobox", { name: "Content Type" });
    await user.selectOptions(filter, "Lecturer video");
    expect(screen.getByText("ALGO", { selector: ".course-resources" })).toBeInTheDocument();
    await user.selectOptions(filter, "Study club");
    expect(screen.queryByText("Algorithm & Programming")).not.toBeInTheDocument();
    expect(screen.getByText("Database Systems")).toBeInTheDocument();
    await user.selectOptions(filter, "Notes only");
    expect(screen.getByText("Calculus")).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "Find a course" }), "ALGO");
    expect(screen.getByText("No courses match your filters")).toBeInTheDocument();
    await user.selectOptions(filter, "All");
    expect(screen.getByText("Algorithm & Programming")).toBeInTheDocument();
  });

  it("groups UTC starts by WIB and expands a busy day without losing sessions", async () => {
    const user = userEvent.setup();
    const busy = Array.from({ length: 5 }, (_, i) => ({
      ...events[0], id: "busy-" + i, title: "Workshop " + i,
      startsAt: `2026-10-31T17:0${4 - i}:00Z`, endsAt: "2026-10-31T18:00:00Z",
    }));
    mount("/study-clubs?month=2026-11", { courses, summaries, events: [...busy, ...events] });
    const day = screen.getByRole("button", { name: "1 November 2026, 5 sessions" });
    expect(within(day).getAllByText(/Workshop/)).toHaveLength(2);
    expect(within(day).getByText("00:00")).toBeInTheDocument();
    expect(within(day).queryByText("00:04")).toBeNull();
    const month = screen.getByRole("region", { name: "This month's sessions" });
    expect(within(month).getByRole("heading", { name: "1 November 2026" })).toBeInTheDocument();
    expect(within(month).getAllByRole("link", { name: /Workshop/ }).map(link => link.getAttribute("href")))
      .toEqual([4, 3, 2, 1, 0].map(i => `/study-clubs/busy-${i}`));
    await user.click(within(day).getByText("+3 more"));
    const selected = screen.getByRole("region", { name: "1 November 2026" });
    expect(within(selected).getAllByRole("link")).toHaveLength(5);
    expect(within(selected).queryByText("Nov")).toBeNull();
    expect(screen.queryByRole("link", { name: /Algorithm Study Club/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Show month" }));
    expect(screen.getByRole("link", { name: /Algorithm Study Club/ })).toBeInTheDocument();
  });

  it("filters campus events by region but keeps online and legacy link-only sessions", async () => {
    const user = userEvent.setup();
    mount("/study-clubs?month=2026-11", {
      courses, summaries,
      regions: [{ id: "bandung", name: "Bandung" }, { id: "bekasi", name: "Bekasi" }],
      events: [
        { ...events[0], regionId: "bandung" },
        { ...events[1], regionId: "bandung", meetingUrl: "https://meet.example.org/" },
        { ...events[2], location: "", meetingUrl: "https://meet.example.org/" },
      ],
    });
    const filter = screen.getByRole("combobox", { name: "Filter events by region" });
    const agenda = within(screen.getByRole("region", { name: "This month's sessions" }));
    await user.selectOptions(filter, "Bekasi");
    expect(agenda.getAllByRole("link")).toHaveLength(2);
    expect(agenda.queryByRole("link", { name: /Database Systems/ })).toBeNull();
    expect(screen.getByRole("button", { name: "4 November 2026, no sessions" })).toBeInTheDocument();
    await user.selectOptions(filter, "Bandung");
    expect(agenda.getAllByRole("link")).toHaveLength(3);
    await user.click(screen.getByRole("button", { name: "Responsi" }));
    expect(agenda.getAllByRole("link")).toHaveLength(1);
    expect(filter).toHaveValue("bandung");
    await user.click(screen.getByRole("button", { name: "4 November 2026, no sessions" }));
    expect(screen.getByText("No sessions on the calendar")).toBeInTheDocument();
  });

  it("replaces session URLs with site chips and preserves punctuation", () => {
    mount("/study-clubs/algorithm-study-club", {
      courses, summaries, events: [{
        ...events[0], description: "Slides: https://drive.google.com/file/d/demo and himti.or.id/study.",
      }],
    });
    const chip = screen.getByRole("link", { name: "HIMTI" });
    expect(chip).toHaveAttribute("href", "https://himti.or.id/study");
    expect(chip.parentElement).toHaveTextContent("Slides: Google Drive and HIMTI.");
    expect(screen.getByRole("link", { name: "Google Drive" })).toHaveAttribute("target", "_blank");
  });

  it("recommends courses on empty search focus, reopens after Escape, and supports keyboard selection", async () => {
    const user = userEvent.setup();
    mount();
    await user.click(screen.getByRole("button", { name: "Search" }));
    const input = screen.getByRole("combobox", {
      name: "Search courses and materials",
    });
    await user.click(input);
    expect(await screen.findByText("Recommended courses")).toBeInTheDocument();
    expect(screen.getAllByRole("option")).toHaveLength(5);
    expect(
      screen.getByRole("option", { name: /Algorithm & Programming/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: /Dynamic Programming/ }),
    ).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(input).toHaveAttribute("aria-expanded", "false");
    await user.click(input);
    expect(input).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Algorithm & Programming",
      }),
    ).toBeInTheDocument();
  });

  it("opens an empty-query course recommendation by pointer", async () => {
    const user = userEvent.setup();
    mount();
    await user.click(screen.getByRole("button", { name: "Search" }));
    await user.click(
      screen.getByRole("combobox", { name: "Search courses and materials" }),
    );
    await user.click(
      await screen.findByRole("option", { name: /Database Systems/ }),
    );
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Database Systems",
      }),
    ).toBeInTheDocument();
  });

  it("includes the expanded demo catalog and finds new courses by code", async () => {
    const user = userEvent.setup();
    mount();
    await screen.findByRole("button", { name: "Distributed Systems" });
    expect(courses).toHaveLength(18);
    expect(new Set(courses.map(course => course.id)).size).toBe(18);
    expect(new Set(courses.map(course => course.code)).size).toBe(18);
    await user.click(screen.getByRole("button", { name: "Search" }));
    await user.type(screen.getByRole("combobox", { name: "Search courses and materials" }), "DIST");
    await user.click(await screen.findByRole("option", { name: /Distributed Systems/ }));
    expect(await screen.findByRole("heading", { level: 1, name: "Distributed Systems" })).toBeInTheDocument();
  });

  it("shows an honest empty recommendation state when no courses are supplied", async () => {
    const user = userEvent.setup();
    mount("/", { courses: [], summaries: [], events: [] });
    await user.click(screen.getByRole("button", { name: "Search" }));
    await user.click(
      screen.getByRole("combobox", { name: "Search courses and materials" }),
    );
    expect(
      await screen.findByText("No courses available yet."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });
  it("suggests and opens courses even when they have no published materials", async () => {
    const user = userEvent.setup();
    mount();
    await user.click(screen.getByRole("button", { name: "Search" }));
    const input = screen.getByRole("combobox", {
      name: "Search courses and materials",
    });
    await user.type(input, "operating");
    expect(
      await screen.findByRole("option", { name: /Operating Systems/ }),
    ).toBeInTheDocument();
    await user.keyboard("{ArrowDown}{Enter}");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Operating Systems",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "No summaries published yet" }),
    ).toBeInTheDocument();
  });

  it("searches courses by name or code from the full search", async () => {
    const user = userEvent.setup();
    mount("/responsi?q=net");
    const course = await screen.findByRole("link", {
      name: /Computer Networks/,
    });
    expect(course).toHaveAttribute("href", "/courses/networks");
    expect(
      screen.queryByRole("heading", { name: "No summaries found" }),
    ).not.toBeInTheDocument();
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Filter by course" }),
      "database",
    );
    expect(
      await screen.findByRole("heading", { name: "No summaries found" }),
    ).toBeInTheDocument();
    await user.clear(
      screen.getByRole("textbox", { name: "Search courses and materials" }),
    );
    await user.type(
      screen.getByRole("textbox", { name: "Search courses and materials" }),
      "db",
    );
    expect(
      await screen.findByRole("link", { name: /Database Systems/ }),
    ).toHaveAttribute("href", "/courses/database");
  });

  it("shows all contributor credits below the material title and pill metadata", async () => {
    mount("/responsi/derivatives");
    const title = await screen.findByRole("heading", {
      level: 1,
      name: "Limits & Derivatives",
    });
    const header = title.closest("header")!;
    const credits = within(header).getByLabelText("Contributors");
    expect(within(credits).getAllByRole("listitem")).toHaveLength(2);
    expect(credits).toHaveTextContent("[Contributor demo: Calculus]");
    expect(credits).toHaveTextContent("[Contributor demo: Reviewer]");
    expect(header.querySelector(".reader-meta")?.nextElementSibling).toBe(
      credits,
    );
    expect(credits.querySelectorAll("li svg")).toHaveLength(2);
    expect(header.querySelectorAll(".reader-meta > span")).toHaveLength(2);
    expect(header.querySelector(".reader-meta")).toHaveTextContent(
      "2026/2027 · Mid Exam",
    );
  });

  it("does not invent a contributor when no credit is supplied", async () => {
    mount("/responsi/dynamic-programming", {
      courses,
      events,
      summaries: [{ ...summaries[0], contributors: [] }],
    });
    expect(
      await screen.findByText("Contributor information is not available yet."),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText("Contributors").querySelector("li"),
    ).toBeNull();
  });
  it("redirects the old Responsi landing page to Courses and keeps summary links", async () => {
    const user = userEvent.setup();
    mount("/responsi", {
      courses,
      events,
      summaries: [
        ...summaries,
        {
          ...summaries[0],
          id: "another-topic",
          title: "Another algorithm topic",
        },
      ],
    });
    expect(await screen.findByRole("textbox", { name: "Find a course" })).toBeInTheDocument();
    for (const name of ["Main navigation", "Footer navigation"]) {
      const nav = within(screen.getByRole("navigation", { name }));
      expect(nav.getAllByRole("link").map(link => link.textContent)).toEqual([
        "Home", "Courses", "Schedule", "Videos",
      ]);
    }
    const course = await screen.findByRole("link", {
      name: /Algorithm & Programming/,
    });
    expect(
      screen.getAllByRole("link", { name: /Algorithm & Programming/ }),
    ).toHaveLength(1);
    expect(
      screen.queryByRole("link", { name: /Dynamic Programming/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Another algorithm topic/ }),
    ).not.toBeInTheDocument();
    await user.click(course);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Algorithm & Programming",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Dynamic Programming/ }),
    ).toHaveAttribute("href", "/responsi/dynamic-programming");
    expect(
      screen.getByRole("link", { name: /Another algorithm topic/ }),
    ).toHaveAttribute("href", "/responsi/another-topic");
  });
  it("suggests matching titles and opens a keyboard-selected result", async () => {
    const user = userEvent.setup();
    mount();
    await user.click(screen.getByRole("button", { name: "Search" }));
    const input = screen.getByRole("combobox", {
      name: "Search courses and materials",
    });
    await user.click(input);
    await user.paste("dynamic");
    expect(
      await screen.findByRole("option", { name: /Dynamic Programming/ }),
    ).toBeInTheDocument();
    await user.keyboard("{ArrowDown}");
    expect(input).toHaveAttribute(
      "aria-activedescendant",
      "summary-suggestion-dynamic-programming",
    );
    await user.keyboard("{Escape}");
    expect(input).toHaveAttribute("aria-expanded", "false");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Dynamic Programming",
      }),
    ).toBeInTheDocument();
  });

  it("opens a clicked suggestion, handles no matches, and labels the schedule", async () => {
    const user = userEvent.setup();
    mount();
    await user.click(screen.getByRole("button", { name: "Search" }));
    expect(
      within(
        screen.getByRole("navigation", { name: "Main navigation" }),
      ).getByRole("link", { name: "Schedule" }),
    ).toHaveAttribute("href", "/study-clubs");
    const input = screen.getByRole("combobox", {
      name: "Search courses and materials",
    });
    await user.type(input, "no-match");
    expect(
      await screen.findByText(
        "No matching courses or materials. Try another keyword.",
      ),
    ).toBeInTheDocument();
    await user.clear(input);
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Recommended courses")).toBeInTheDocument();
    await user.paste("normalization");
    await user.click(
      await screen.findByRole("option", { name: /Database Normalization/ }),
    );
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Database Normalization",
      }),
    ).toBeInTheDocument();
  });
  it("starts with Search and course buttons, then opens resources for the selected course", async () => {
    const user = userEvent.setup();
    mount();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /Your learning, all in one place/,
      }),
    ).toBeInTheDocument();
    const launcher = screen.getByRole("group", { name: "Draggable learning launcher" });
    await screen.findByRole("button", { name: "Algorithm & Programming" });
    expect(launcher.querySelectorAll(".watch-bubble button")).toHaveLength(courses.length + 1);
    expect(within(launcher).getAllByRole("button", { name: /^Show \d+ courses? (left|right|above|below)$/ }).length).toBeGreaterThan(0);
    expect(launcher.querySelectorAll('[data-bubble-id^="course-"] .bubble-tone-2')).toHaveLength(courses.length);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Semester 1" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Responsi" })).not.toBeInTheDocument();
    const initialCourse = screen.getByRole("button", { name: "Algorithm & Programming" });
    const initialTone = initialCourse.querySelector(".watch-bubble-surface")?.className;
    expect(within(initialCourse).queryByText("ALGO")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Algorithm & Programming" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Your learning");
    expect(initialCourse).toHaveAttribute("aria-pressed", "true");
    expect(initialCourse.querySelector(".watch-bubble-surface")?.className).toBe(initialTone);
    expect(launcher.querySelectorAll(".watch-bubble button")).toHaveLength(courses.length + 1);
    const material = screen.getByRole("link", { name: "Materi Responsi" });
    expect(material.querySelector(".bubble-tone-0")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Study Club" }).querySelector(".bubble-tone-0")).toBeInTheDocument();
    expect(material).toHaveAttribute("href", "/responsi?course=algorithm");
    expect(launcher).toContainElement(material);
    await user.click(material);
    await screen.findByRole("link", { name: /Dynamic Programming/ });
    expect(screen.queryByRole("link", { name: /Database Systems/ })).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Filter by course" })).toHaveValue("algorithm");
  });
  it("toggles inline resources without leaving Home and restores Search focus", async () => {
    const user = userEvent.setup();
    mount();
    await screen.findByRole("button", { name: "Database Systems" });
    await user.click(screen.getByRole("button", { name: "Database Systems" }));
    expect(screen.getByRole("link", { name: "Study Club" })).toHaveAttribute("href", "/study-clubs?type=Study+Club&course=database");
    await user.click(screen.getByRole("button", { name: "Database Systems" }));
    expect(screen.queryByRole("link", { name: "Study Club" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Database Systems" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Database Systems" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Search" }));
    const input = screen.getByRole("combobox", { name: "Search courses and materials" });
    await user.type(input, "algorithm");
    expect(await screen.findByRole("option", { name: /Algorithm & Programming/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("button", { name: "Search" })).toHaveFocus();
  });
  it("switches the selected course and clears the inline choices when deselecting it", async () => {
    const user = userEvent.setup();
    mount();
    const algorithm = await screen.findByRole("button", { name: "Algorithm & Programming" });
    await user.click(algorithm);
    const database = screen.getByRole("button", { name: "Database Systems" });
    await user.click(database);
    expect(algorithm).toHaveAttribute("aria-pressed", "false");
    expect(database).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("link", { name: "Materi Responsi" })).toHaveAttribute("href", "/responsi?course=database");
    await user.click(database);
    expect(screen.queryByRole("link", { name: "Materi Responsi" })).not.toBeInTheDocument();
  });
  it("opens a course's Study Club sessions directly", async () => {
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole("button", { name: "Database Systems" }));
    await user.click(screen.getByRole("link", { name: "Study Club" }));
    expect(await screen.findByRole("combobox", { name: "Filter events by course" })).toHaveValue("database");
    expect(screen.getByRole("button", { name: "Study Club" })).toHaveAttribute("aria-pressed", "true");
  });
  it("keeps course filtering when switching schedule types", async () => {
    const user = userEvent.setup();
    mount("/study-clubs?type=Study+Club&course=algorithm&month=2026-11");
    await screen.findByRole("heading", { name: "November 2026" });
    const agenda = screen.getByRole("region", { name: "This month's sessions" });
    expect(within(agenda).getByRole("link", { name: /Algorithm Study Club/ })).toBeInTheDocument();
    expect(within(agenda).queryByRole("link", { name: /Database Study Club/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Responsi" }));
    expect(within(agenda).queryByRole("link", { name: /Computer Architecture Responsi/ })).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Filter events by course" })).toHaveValue("algorithm");
  });
  it("keeps Search available without inventing courses in an empty catalog", async () => {
    const user = userEvent.setup();
    mount("/", { courses: [], summaries: [], events: [] });
    expect(await screen.findByRole("heading", { name: "No courses available yet" })).toBeInTheDocument();
    const launcher = screen.getByRole("group", { name: "Draggable learning launcher" });
    expect(within(launcher).getAllByRole("button")).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByRole("combobox", { name: "Search courses and materials" })).toBeInTheDocument();
  });
  it("searches from Home and opens a readable summary without login", async () => {
    const user = userEvent.setup();
    mount();
    await user.click(screen.getByRole("button", { name: "Search" }));
    await user.click(
      screen.getByRole("combobox", { name: "Search courses and materials" }),
    );
    await user.paste("normalization");
    await user.click(screen.getByRole("button", { name: "Search resources" }));
    await user.click(
      await screen.findByRole("link", { name: /Database Normalization/ }),
    );
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Database Normalization",
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole(
        "heading",
        { name: "Normal forms" },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
  });

  it("combines summary-title search with course filtering and clears an empty result", async () => {
    const user = userEvent.setup();
    mount("/responsi?q=dynamic&course=database");
    expect(
      await screen.findByRole("heading", { name: "No summaries found" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(
      await screen.findByRole("link", { name: /Algorithm & Programming/ }),
    ).toBeInTheDocument();
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Filter by course" }),
      "calculus",
    );
    expect(
      screen.getByRole("link", { name: /Limits & Derivatives/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Dynamic Programming/ }),
    ).not.toBeInTheDocument();
  });

  it("shows both session types, filters, and opens event details", async () => {
    const user = userEvent.setup();
    mount("/study-clubs?month=2026-11");
    await screen.findByRole("heading", { name: "November 2026" });
    await user.click(screen.getByRole("button", { name: "Responsi" }));
    expect(screen.getByRole("group", { name: "Event type" })).toHaveAttribute("data-active-index", "2");
    const agenda = screen.getByRole("region", {
      name: "This month's sessions",
    });
    expect(
      within(agenda).queryByRole("link", { name: /Algorithm Study Club/ }),
    ).not.toBeInTheDocument();
    await user.click(
      within(agenda).getByRole("link", {
        name: /Computer Architecture Responsi/,
      }),
    );
    expect(
      await screen.findByRole("heading", { name: "Session details" }),
    ).toBeInTheDocument();
    expect(screen.getByText("19:00–21:00 WIB")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Open registration/ }),
    ).not.toBeInTheDocument();
  });

  it("shows no invented videos and handles missing resources", async () => {
    mount("/videos");
    expect(
      await screen.findByRole("heading", {
        name: "No recordings available yet",
      }),
    ).toBeInTheDocument();
    expect(document.querySelector("iframe")).toBeNull();
  });

  it("embeds a valid supplied recording and preserves its course relationship", async () => {
    mount("/videos?event=algorithm-study-club", {
      courses,
      summaries,
      events: [
        {
          ...events[0],
          recordingUrl: "https://www.youtube.com/watch?v=abcdefghijk",
        },
      ],
    });
    const player = await screen.findByTitle("Algorithm Study Club recording");
    expect(player).toHaveAttribute(
      "src",
      "https://www.youtube-nocookie.com/embed/abcdefghijk",
    );
    expect(screen.getByRole("link", { name: "Open course" })).toHaveAttribute(
      "href",
      "/courses/algorithm",
    );
  });

  it("does not expose a nonexistent summary", async () => {
    mount("/responsi/private-or-expired");
    expect(
      await screen.findByRole("heading", { name: "Summary not available" }),
    ).toBeInTheDocument();
  });

  it("renders no footer on Home and keeps it on other pages", () => {
    mount("/");
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
    expect(document.querySelector(".site-shell")).toHaveClass("is-home");
  });

  it.each(["/courses", "/study-clubs", "/videos"])(
    "renders the footer on %s",
    (path) => {
      mount(path);
      expect(
        within(screen.getByRole("contentinfo")).getByRole("navigation", {
          name: "Footer navigation",
        }),
      ).toBeInTheDocument();
      expect(document.querySelector(".site-shell")).not.toHaveClass("is-home");
    },
  );

  it("opens and closes mobile navigation with Escape", async () => {
    const user = userEvent.setup();
    mount();
    const toggle = screen.getByRole("button", { name: "Open navigation" });
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    within(screen.getByRole("navigation", { name: "Main navigation" }))
      .getByRole("link", { name: "Videos" })
      .focus();
    await user.keyboard("{Escape}");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveFocus();
  });

  it("renders mathematical content and highlighted code", async () => {
    mount("/responsi/dynamic-programming");
    await screen.findByRole("heading", { name: "A Fibonacci example" });
    expect(document.querySelector(".katex")).not.toBeNull();
    expect(document.querySelector("code.hljs")).not.toBeNull();
  });

  it("shows only supplied external actions and informational quota", async () => {
    const now = Date.now();
    mount("/study-clubs/algorithm-study-club", {
      courses,
      summaries,
      events: [
        {
          ...events[0],
          startsAt: new Date(now + hourMs).toISOString(),
          endsAt: new Date(now + 2 * hourMs).toISOString(),
          quota: 50,
          registrationUrl: "https://example.org/register",
          meetingUrl: "https://example.org/meeting",
        },
      ],
    });
    expect(
      await screen.findByText("50 participants (informational)"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Register/ }),
    ).toHaveAttribute("href", "https://example.org/register");
    expect(screen.getByRole("link", { name: /Join meeting/ })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
  });

  it("shows the meeting link and a separate message for missing registration", async () => {
    const now = Date.now();
    mount("/study-clubs/algorithm-study-club", {
      courses,
      summaries,
      events: [
        {
          ...events[0],
          startsAt: new Date(now - hourMs).toISOString(),
          endsAt: new Date(now + hourMs).toISOString(),
          meetingUrl: "https://zoom.us/j/123456789",
        },
      ],
    });
    expect(
      await screen.findByRole("link", { name: /Join meeting/ }),
    ).toHaveAttribute("href", "https://zoom.us/j/123456789");
    expect(
      screen.getByText("Registration link isn’t available yet."),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Meeting link isn’t available yet."),
    ).not.toBeInTheDocument();
  });

  it.each(["Study Club", "Responsi"] as const)(
    "shows when a %s session has ended and keeps its recording available",
    async (type) => {
      const now = Date.now();
      mount("/study-clubs/algorithm-study-club", {
        courses,
        summaries,
        events: [
          {
            ...events[0],
            type,
            startsAt: new Date(now - 2 * hourMs).toISOString(),
            endsAt: new Date(now - hourMs).toISOString(),
            registrationUrl: "https://example.org/register",
            meetingUrl: "https://zoom.us/j/123456789",
            recordingUrl: "https://youtu.be/dQw4w9WgXcQ",
          },
        ],
      });
      expect(
        await screen.findByText(`This ${type} session has ended.`),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("link", { name: /Register|Join meeting/ }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "Watch recording" }),
      ).toBeInTheDocument();
    },
  );

  it("does not open a popup without an active announcement", () => {
    mount();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens on direct entry, stays dismissed across navigation and keeps the home banner", async () => {
    const user = userEvent.setup();
    mount("/courses", {
      courses,
      summaries,
      events,
      videos: [],
      announcement: {
        text: "Mid Exam Responsi registration is open",
        link: "https://himti.or.id/responsi",
      },
    });
    const dialog = screen.getByRole("dialog", { name: "Announcement" });
    expect(dialog).toHaveTextContent("Mid Exam Responsi registration is open");
    expect(within(dialog).getByRole("link")).toHaveAttribute("href", "https://himti.or.id/responsi");
    await user.click(within(dialog).getByRole("button", { name: "Close announcement" }));
    await user.click(within(screen.getByRole("navigation", { name: "Main navigation" })).getByText("Home"));
    expect(screen.queryByRole("dialog")).toBeNull();
    const banner = screen.getByRole("link", {
      name: /Mid Exam Responsi registration is open/,
    });
    expect(banner).toHaveAttribute("href", "https://himti.or.id/responsi");
    expect(banner).toHaveAttribute("target", "_blank");
  });

  it("renders standalone tutor videos on Videos and Course pages with Tutor credit", async () => {
    const videos: CourseVideo[] = [
      {
        id: "dp-tutor-video",
        title: "Dynamic Programming Deep Dive",
        courseId: "algorithm",
        tutor: "Kak Andi",
        youtubeVideoId: "abcdefghijk",
        youtubeUrl: "https://youtu.be/abcdefghijk",
      },
    ];
    mount("/videos?video=dp-tutor-video", { courses, summaries, events, videos, announcement: null });
    const player = await screen.findByTitle("Dynamic Programming Deep Dive video");
    expect(player).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/abcdefghijk");
    expect(screen.getAllByText(/Tutor: Kak Andi/).length).toBeGreaterThan(0);
  });

  it("renders course content badges on Courses page", async () => {
    const videos: CourseVideo[] = [
      {
        id: "dp-tutor-video",
        title: "DP Deep Dive",
        courseId: "algorithm",
        tutor: "Kak Andi",
        youtubeVideoId: "abcdefghijk",
        youtubeUrl: "https://youtu.be/abcdefghijk",
      },
    ];
    mount("/courses", { courses, summaries, events, videos, announcement: null });
    const algorithm = await screen.findByRole("link", { name: /Algorithm & Programming/ });
    expect(within(algorithm).getByText("Lecturer video")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Database Systems/ })).toHaveTextContent("Study club");
    expect(screen.getByRole("link", { name: /Calculus/ })).toHaveTextContent("Notes only");
  });

  it.each([
    ["algorithm", "ALGO", "Lecturer video"],
    ["database", "DB", "Study club"],
    ["calculus", "CALC", "Notes only"],
  ])("shows just the code and resource badge in the %s course header", (id, code, badge) => {
    mount(`/courses/${id}`, {
      courses, summaries, events,
      videos: [{ id: "intro", title: "Intro", courseId: "algorithm", tutor: "Andi", youtubeVideoId: "abcdefghijk", youtubeUrl: "https://youtu.be/abcdefghijk" }],
    });
    const header = screen.getByRole("heading", { level: 1 }).closest("header")!;
    const meta = header.querySelector(".course-meta")!;
    expect(Array.from(meta.children, item => item.textContent)).toEqual([code, badge]);
    expect(header).toHaveTextContent(courses.find(course => course.id === id)!.description);
  });

  it("keeps a long course title and code without empty description or badge placeholders", () => {
    const course = { ...courses[0], name: "Design and Analysis of Algorithms", code: "COMP6106001", description: "  " };
    mount(`/courses/${course.id}`, { courses: [course], summaries: [], events: [] });
    const header = screen.getByRole("heading", { level: 1, name: course.name }).closest("header")!;
    expect(header.querySelector(".course-meta")?.textContent).toBe(course.code);
    expect(header.querySelector(".course-badge")).toBeNull();
    expect(header.querySelector("p")).toBeNull();
  });

  it("keeps unpublished course resources empty instead of borrowing another course's data", async () => {
    mount("/courses/networks");
    expect(
      await screen.findByRole("heading", {
        name: "No summaries published yet",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "No upcoming sessions" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Dynamic Programming/ }),
    ).not.toBeInTheDocument();
  });

  it("lists only sessions that have not ended under Upcoming sessions, soonest first", () => {
    const now = Date.now();
    const at = (start: number, end: number) => ({
      startsAt: new Date(now + start * hourMs).toISOString(),
      endsAt: new Date(now + end * hourMs).toISOString(),
    });
    mount("/courses/algorithm", {
      courses, summaries,
      events: [
        { ...events[0], id: "later", title: "Later session", ...at(5, 6) },
        { ...events[0], id: "ended", title: "Ended session", ...at(-3, -2) },
        { ...events[0], id: "live", title: "Live session", ...at(-1, 1) },
      ],
    });
    const list = screen.getByRole("heading", { name: "Upcoming sessions" }).closest("section")!;
    expect(within(list).getAllByRole("link").map(link => link.getAttribute("href")))
      .toEqual(["/study-clubs/live", "/study-clubs/later"]);
  });

  it("labels an online session and hides an empty description", () => {
    const startsAt = new Date(Date.now() + hourMs).toISOString();
    const endsAt = new Date(Date.now() + 2 * hourMs).toISOString();
    mount("/study-clubs/algorithm-study-club", {
      courses, summaries, events: [{ ...events[0], startsAt, endsAt, location: " ", description: " " }],
    });
    expect(screen.getByText("Location").nextElementSibling).toHaveTextContent(/^Online$/);
    expect(screen.getByText("Study Club · Online")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "About this session" })).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: "Before you join" })).toBeInTheDocument();
  });

  it("marks today on the current month and counts one session correctly", () => {
    const today = new Date();
    mount("/study-clubs", {
      courses, summaries, events: [{
        ...events[0], startsAt: today.toISOString(), endsAt: new Date(today.getTime() + hourMs).toISOString(),
      }],
    });
    const day = document.querySelectorAll('.calendar-day[aria-current="date"]');
    expect(day).toHaveLength(1);
    expect(day[0]).toHaveAccessibleName(new RegExp(`^${Number(eventDay(today.toISOString()))} .*, 1 session$`));
  });

  it("does not mark today in another month", () => {
    mount("/study-clubs?month=1999-01");
    expect(document.querySelector('[aria-current="date"]')).toBeNull();
  });

  it.each([
    ["/courses", "Courses"],
    ["/study-clubs", "Schedule"],
    ["/videos", "Videos"],
  ])("uses one name for %s in the menu, breadcrumb and browser tab", (path, name) => {
    mount(path);
    expect(within(screen.getByRole("navigation", { name: "Main navigation" })).getByRole("link", { name }))
      .toHaveAttribute("href", path);
    expect(within(screen.getByRole("navigation", { name: "Breadcrumb" })).getByText(name))
      .toHaveAttribute("aria-current", "page");
    expect(document.title).toBe(`${name} | HIMTI Education`);
  });

  it.each([
    ["/", "HIMTI Education"],
    ["/courses/algorithm", "Algorithm & Programming | HIMTI Education"],
    ["/study-clubs/algorithm-study-club", "Algorithm Study Club | HIMTI Education"],
    ["/responsi/dynamic-programming", "Dynamic Programming | HIMTI Education"],
    ["/missing", "Page not available | HIMTI Education"],
  ])("sets the browser tab title on %s", (path, title) => {
    mount(path);
    expect(document.title).toBe(title);
  });
});

describe("public input helpers", () => {
  it("searches titles, not summary bodies", () => {
    expect(findSummaries(summaries, "Fibonacci", "")).toHaveLength(0);
    expect(findSummaries(summaries, " DYNAMIC ", "algorithm")).toHaveLength(1);
  });
  it("rejects untrusted embeds and unsafe external links", () => {
    expect(
      youtubeEmbedUrl("https://youtube.com.evil.test/watch?v=abcdefghijk"),
    ).toBeNull();
    expect(youtubeEmbedUrl("javascript:alert(1)")).toBeNull();
    expect(youtubeEmbedUrl("https://youtu.be/abcdefghijk")).toBe(
      "https://www.youtube-nocookie.com/embed/abcdefghijk",
    );
    expect(safeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(safeExternalUrl("https://example.org/meeting")).toBe(
      "https://example.org/meeting",
    );
  });
});
