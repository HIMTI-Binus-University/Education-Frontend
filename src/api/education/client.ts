import type { JSONContent } from "@tiptap/react";
import type {
  AcademicEvent,
  Announcement,
  Course,
  CourseVideo,
  Summary,
  SummaryMetadata,
} from "../../data/education";
import { isCourseIconName } from "../../data/education";

export interface EducationData {
  regions: { id: string; name: string }[];
  courses: Course[];
  summaries: SummaryMetadata[];
  events: AcademicEvent[];
  videos: CourseVideo[];
  announcement: Announcement | null;
}

export class PublicApiError extends Error {
  constructor(message: string, public status?: number) { super(message); }
}

const baseUrl = (import.meta.env.VITE_PUBLIC_API_BASE_URL || "/api/public").replace(/\/+$/, "");
const object = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === "string";
const identifier = (value: unknown): value is string => text(value) && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const invalid = (): never => { throw new PublicApiError("Invalid public API response"); };

function httpsUrl(value: unknown): string {
  if (!text(value)) return invalid();
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return invalid();
  } catch { return invalid(); }
  return value;
}

function course(value: unknown): Course {
  if (!object(value) || !identifier(value.id) || !text(value.name) || !value.name.trim() || !text(value.code) || !value.code.trim() || !text(value.description)) return invalid();
  if (value.icon !== undefined && value.icon !== null && !text(value.icon)) return invalid();
  const icon = isCourseIconName(value.icon) ? value.icon : null;
  return {
    id: value.id,
    name: value.name,
    code: value.code,
    ...(value.icon === undefined ? {} : { icon }),
    description: value.description,
  };
}

function metadata(value: unknown): SummaryMetadata {
  if (!object(value) || !identifier(value.id) || !text(value.title) || !value.title.trim() || !identifier(value.courseId) || !text(value.academicPeriod) || !["Mid Exam", "Final Exam"].includes(String(value.examType)) || !Array.isArray(value.contributors)) return invalid();
  const contributors = value.contributors.map(item => {
    if (!object(item) || !identifier(item.id) || !text(item.displayName) || !item.displayName.trim()) return invalid();
    return { id: item.id, displayName: item.displayName };
  });
  unique(contributors);
  return { id: value.id, title: value.title, courseId: value.courseId, academicPeriod: value.academicPeriod, examType: value.examType as SummaryMetadata["examType"], contributors };
}

function event(value: unknown): AcademicEvent {
  if (!object(value) || !identifier(value.id) || !text(value.title) || !value.title.trim() || !identifier(value.courseId) || !["Study Club", "Responsi"].includes(String(value.type)) || !text(value.location) || !text(value.description)) return invalid();
  if (value.lecturer !== undefined && value.lecturer !== null && !text(value.lecturer)) return invalid();
  if (value.regionId != null && !identifier(value.regionId)) return invalid();
  const timestamp = (time: unknown): time is string => text(time) && /(?:Z|[+-]\d{2}:\d{2})$/.test(time) && Number.isFinite(Date.parse(time));
  if (!timestamp(value.startsAt) || !timestamp(value.endsAt) || Date.parse(value.endsAt) <= Date.parse(value.startsAt)) return invalid();
  if (value.quota !== undefined && (!Number.isInteger(value.quota) || Number(value.quota) < 0)) return invalid();
  const links: Partial<Pick<AcademicEvent, "meetingUrl" | "registrationUrl" | "recordingUrl">> = {};
  for (const key of ["meetingUrl", "registrationUrl", "recordingUrl"] as const) {
    if (value[key] === undefined) continue;
    links[key] = httpsUrl(value[key]);
  }
  return {
    id: value.id,
    title: value.title,
    courseId: value.courseId,
    type: value.type as AcademicEvent["type"],
    ...(value.lecturer === undefined ? {} : { lecturer: value.lecturer }),
    startsAt: value.startsAt,
    endsAt: value.endsAt,
    location: value.location,
    regionId: value.regionId ?? null,
    description: value.description,
    ...links,
    ...(value.quota === undefined ? {} : { quota: Number(value.quota) }),
  };
}

function video(value: unknown): CourseVideo {
  if (
    !object(value) ||
    !identifier(value.id) ||
    !text(value.title) ||
    !value.title.trim() ||
    !identifier(value.courseId) ||
    (value.tutor !== undefined && value.tutor !== null && !text(value.tutor)) ||
    !text(value.youtubeVideoId) ||
    !/^[\w-]{11}$/.test(value.youtubeVideoId) ||
    !text(value.youtubeUrl)
  ) {
    return invalid();
  }
  return {
    id: value.id,
    title: value.title,
    courseId: value.courseId,
    tutor: value.tutor ?? null,
    youtubeVideoId: value.youtubeVideoId,
    youtubeUrl: httpsUrl(value.youtubeUrl),
  };
}

function announcement(value: unknown): Announcement | null {
  if (value === undefined || value === null) return null;
  if (!object(value) || !text(value.text) || !value.text.trim()) return invalid();
  return { text: value.text.trim(), link: httpsUrl(value.link) };
}

function unique(items: { id: string }[]) {
  if (new Set(items.map(item => item.id)).size !== items.length) invalid();
}

export function parseCatalog(value: unknown): EducationData {
  if (!object(value) || !Array.isArray(value.courses) || !Array.isArray(value.summaries) || !Array.isArray(value.events)) return invalid();
  if (value.videos !== undefined && !Array.isArray(value.videos)) return invalid();
  if (value.regions !== undefined && !Array.isArray(value.regions)) return invalid();
  const result: EducationData = {
    regions: (value.regions ?? []).map((region) => {
      if (!object(region) || !identifier(region.id) || !text(region.name) || !region.name.trim()) return invalid();
      return { id: region.id, name: region.name };
    }),
    courses: value.courses.map(course).sort((a, b) => a.name.localeCompare(b.name, "en")),
    summaries: value.summaries.map(metadata),
    events: value.events.map(event),
    videos: (value.videos ?? []).map(video),
    announcement: announcement(value.announcement),
  };
  unique(result.courses); unique(result.summaries); unique(result.events); unique(result.videos);
  unique(result.regions);
  if (new Set(result.courses.map(item => item.code.toLowerCase())).size !== result.courses.length) return invalid();
  const courseIds = new Set(result.courses.map(item => item.id));
  if (
    result.summaries.some(item => !courseIds.has(item.courseId)) ||
    result.events.some(item => !courseIds.has(item.courseId)) ||
    result.videos.some(item => !courseIds.has(item.courseId))
  ) return invalid();
  return result;
}

export function parseSummary(value: unknown, id: string): Summary {
  const result = metadata(value);
  if (!object(value) || result.id !== id || !object(value.content) || value.content.type !== "doc" || !Array.isArray(value.content.content)) return invalid();
  let nodes = 0;
  const nodeTypes = new Set(["doc", "text", "paragraph", "heading", "blockquote", "bulletList", "orderedList", "listItem", "horizontalRule", "hardBreak", "codeBlock", "image", "table", "tableRow", "tableHeader", "tableCell", "inlineMath", "blockMath"]);
  const validate = (node: unknown, depth: number): boolean => {
    if (++nodes > 20000 || depth > 40 || !object(node) || !text(node.type) || !nodeTypes.has(node.type)) return false;
    if (node.text !== undefined && !text(node.text)) return false;
    if (node.attrs !== undefined && !object(node.attrs)) return false;
    if (node.marks !== undefined && (!Array.isArray(node.marks) || !node.marks.every(mark => object(mark) && ["bold", "italic", "strike", "code", "link", "underline"].includes(String(mark.type)) && (mark.attrs === undefined || object(mark.attrs))))) return false;
    if (node.type === "text" && !text(node.text)) return false;
    if (["inlineMath", "blockMath"].includes(node.type) && (!object(node.attrs) || !text(node.attrs.latex))) return false;
    if (node.type === "heading" && (!object(node.attrs) || ![2, 3].includes(Number(node.attrs.level)))) return false;
    return node.content === undefined || (Array.isArray(node.content) && node.content.every(child => validate(child, depth + 1)));
  };
  if (!validate(value.content, 0)) return invalid();
  return { ...result, content: value.content as JSONContent };
}

async function request(path: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(`${baseUrl}${path}`, { headers: { Accept: "application/json" }, credentials: "omit", signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) });
  if (!response.ok) throw new PublicApiError("Public API request failed", response.status);
  if (!/application\/(?:[\w.-]+\+)?json\b/i.test(response.headers.get("content-type") ?? "")) return invalid();
  try { return await response.json(); }
  catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    return invalid();
  }
}

export async function fetchCatalog(signal: AbortSignal) {
  return parseCatalog(await request("/catalog", signal));
}

export async function fetchSummary(id: string, signal: AbortSignal) {
  if (!identifier(id)) return null;
  try { return parseSummary(await request(`/summaries/${encodeURIComponent(id)}`, signal), id); }
  catch (error) {
    if (error instanceof PublicApiError && error.status === 404) return null;
    throw error;
  }
}
