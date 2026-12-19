import type { JSONContent } from "@tiptap/react";

export const courseIconNames = [
  "BookOpen",
  "GraduationCap",
  "Library",
  "Code",
  "CodeXml",
  "Terminal",
  "Braces",
  "Binary",
  "Database",
  "Server",
  "Network",
  "Cloud",
  "Cpu",
  "CircuitBoard",
  "Monitor",
  "Laptop",
  "Smartphone",
  "Globe",
  "Shield",
  "Lock",
  "Brain",
  "Bot",
  "Calculator",
  "Sigma",
  "ChartBar",
  "ChartLine",
  "GitBranch",
  "Workflow",
  "Palette",
  "PenTool",
] as const;
export type CourseIconName = typeof courseIconNames[number];

const courseIconNameSet = new Set<string>(courseIconNames);

export function isCourseIconName(value: unknown): value is CourseIconName {
  return typeof value === "string" && courseIconNameSet.has(value);
}

export interface Course {
  id: string;
  name: string;
  code: string;
  semester: number;
  icon?: CourseIconName | null;
  description: string;
}

const courseIconRules: [CourseIconName, RegExp][] = [
  ["Database", /\b(databases?|basis data|pangkalan data|sql|db|dbms|rdbms)\b/],
  ["Shield", /\b(information security|keamanan informasi|cybersecurity|cryptography)\b/],
  ["Terminal", /\b(operating systems?|sistem operasi|linux|unix|os)\b/],
  ["Network", /\b(networks?|networking|jaringan|distributed systems?|sistem terdistribusi|net)\b/],
  ["Sigma", /\b(mathematics|math|matematika|calculus|kalkulus|algebra|aljabar|statistics|statistika|statistik|probability|probabilitas|diskrit|calc|stat|linalg|dmath)\b/],
  ["Cpu", /\b(architecture|arsitektur|computer graphics|grafika komputer|software engineering|rekayasa perangkat lunak|arch|cg|se)\b/],
  ["CodeXml", /\b(programming|pemrograman|algorithms?|algoritma|data structures?|struktur data|web|coding|oop|algo|ds)\b/],
];

export function resolveCourseIcon(
  course: Pick<Course, "name" | "code"> & { icon?: string | null },
): CourseIconName {
  if (isCourseIconName(course.icon)) return course.icon;
  for (const value of [course.name, course.code]) {
    const normalized = value.toLocaleLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
    const match = courseIconRules.find(([, pattern]) => pattern.test(normalized));
    if (match) return match[0];
  }
  return "BookOpen";
}

export interface CourseVideo {
  id: string;
  title: string;
  courseId: string;
  tutor: string | null;
  youtubeVideoId: string;
  youtubeUrl: string;
}

export interface Announcement {
  text: string;
  link: string;
}

export type CourseBadge = "Lecturer video" | "Study club" | "Notes only";

export function resolveCourseBadge(
  courseId: string,
  data: {
    summaries: SummaryMetadata[];
    events: AcademicEvent[];
    videos?: CourseVideo[];
  },
): CourseBadge | null {
  const courseVideos = (data.videos ?? []).filter((v) => v.courseId === courseId);
  const courseEvents = data.events.filter((e) => e.courseId === courseId);
  const courseSummaries = data.summaries.filter((s) => s.courseId === courseId);

  if (
    courseVideos.some((v) => Boolean(v.tutor?.trim())) ||
    courseEvents.some((e) => Boolean(e.lecturer?.trim()))
  ) {
    return "Lecturer video";
  }
  if (courseEvents.some((e) => e.type === "Study Club")) {
    return "Study club";
  }
  if (courseSummaries.length > 0) {
    return "Notes only";
  }
  return null;
}

export interface Contributor {
  id: string;
  displayName: string;
}

export interface SummaryMetadata {
  id: string;
  title: string;
  courseId: string;
  academicPeriod: string;
  semester: number;
  examType: "Mid Exam" | "Final Exam";
  contributors: Contributor[];
}

export interface Summary extends SummaryMetadata {
  content: JSONContent;
}

export interface AcademicEvent {
  id: string;
  title: string;
  type: "Study Club" | "Responsi";
  courseId: string;
  lecturer?: string | null;
  startsAt: string;
  endsAt: string;
  location: string;
  description: string;
  meetingUrl?: string;
  registrationUrl?: string;
  quota?: number;
  recordingUrl?: string;
}

export function findSummaries<T extends SummaryMetadata>(items: T[], search: string, courseId: string) {
  const term = search.trim().toLocaleLowerCase();
  return items.filter(item => (!courseId || item.courseId === courseId) && item.title.toLocaleLowerCase().includes(term));
}

export function findCourses(items: Course[], search: string) {
  const term = search.trim().toLocaleLowerCase();
  return items.filter(course => course.name.toLocaleLowerCase().includes(term) || course.code.toLocaleLowerCase().includes(term));
}

export function youtubeEmbedUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    const id = host === "youtu.be" ? url.pathname.slice(1)
      : ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host)
        ? url.pathname === "/watch" ? url.searchParams.get("v") : url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)$/)?.[1]
        : null;
    return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  } catch { return null; }
}

export function safeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
