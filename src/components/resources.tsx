import type { EducationData } from "../api/education/queries";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Binary,
  BookOpen,
  Bot,
  Braces,
  Brain,
  Calculator,
  CalendarDays,
  ChartBar,
  ChartLine,
  ChevronRight,
  CircuitBoard,
  Cloud,
  Code,
  CodeXml,
  Cpu,
  Database,
  FileText,
  GitBranch,
  Globe,
  GraduationCap,
  Laptop,
  Library,
  Lock,
  Monitor,
  Network,
  Palette,
  PenTool,
  Play,
  Server,
  Shield,
  Sigma,
  Smartphone,
  Terminal,
  Video,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import {
  safeExternalUrl,
  youtubeEmbedUrl,
  resolveCourseIcon,
  courseMetadata,
  eventLocation,
  resolveCourseBadge,
  type CourseBadge,
  type CourseIconName,
  type Course,
  type CourseVideo,
  type SummaryMetadata,
  type AcademicEvent,
} from "../data/education";
import { usePageTitle } from "../hooks/use-page-title";
import { eventDay, eventMonth, eventTime } from "../utils/date";

const courseIcons: Record<CourseIconName, LucideIcon> = {
  BookOpen,
  GraduationCap,
  Library,
  Code,
  CodeXml,
  Terminal,
  Braces,
  Binary,
  Database,
  Server,
  Network,
  Cloud,
  Cpu,
  CircuitBoard,
  Monitor,
  Laptop,
  Smartphone,
  Globe,
  Shield,
  Lock,
  Brain,
  Bot,
  Calculator,
  Sigma,
  ChartBar,
  ChartLine,
  GitBranch,
  Workflow,
  Palette,
  PenTool,
};

export function CourseBadgePill({ badge }: { badge?: CourseBadge | null }) {
  if (!badge) return null;
  const tone =
    badge === "Lecturer video"
      ? "lecturer"
      : badge === "Study club"
        ? "study-club"
        : "notes";
  const Icon = tone === "lecturer" ? Play : tone === "study-club" ? CalendarDays : FileText;
  return (
    <span className={`course-badge is-${tone}`}>
      <Icon size={14} aria-hidden="true" />
      {badge}
    </span>
  );
}

export function CourseIcon({ course }: { course: Course }) {
  return <IconTile icon={courseIcons[resolveCourseIcon(course)]} />;
}

export function IconTile({
  icon: Icon,
  small = false,
}: {
  icon: LucideIcon;
  small?: boolean;
}) {
  return (
    <span className={`icon-tile${small ? " small" : ""}`}>
      <Icon aria-hidden="true" size={small ? 20 : 24} strokeWidth={1.8} />
    </span>
  );
}

export function SectionHeading({
  icon,
  title,
  description,
  to,
  action = "View all",
  id,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  to?: string;
  action?: string;
  id?: string;
}) {
  return (
    <div className="section-heading">
      <div className="section-title">
        <IconTile icon={icon} />
        <div>
          <h2 id={id}>{title}</h2>
          {description && <p>{description}</p>}
        </div>
      </div>
      {to && (
        <Link className="text-link" to={to}>
          {action}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

export function CourseCard({
  course,
  detailed = false,
  data,
}: {
  course: Course;
  detailed?: boolean;
  data: EducationData;
}) {
  return (
    <Link
      to={`/courses/${course.id}`}
      className={`course-card panel${detailed ? " detailed" : ""}`}
    >
      <CourseIcon course={course} />
      <div>
        <h3>{course.name}</h3>
        {detailed && course.description.trim() && <p>{course.description}</p>}
        <div className="course-card-meta">
          <span className="course-resources">{courseMetadata(course, data)}</span>
          <CourseBadgePill badge={resolveCourseBadge(course.id, data)} />
        </div>
      </div>
      <ChevronRight className="row-chevron" size={19} aria-hidden="true" />
    </Link>
  );
}

export function SummaryList({
  summaries,
  courses,
}: {
  summaries: SummaryMetadata[];
  courses: Course[];
}) {
  return (
    <div className="panel resource-list">
      {summaries.map((summary) => (
        <Link
          className="resource-row"
          to={`/responsi/${summary.id}`}
          key={summary.id}
        >
          <IconTile icon={FileText} small />
          <div className="row-copy">
            <h3>{summary.title}</h3>
            <p>
              {courses.find((course) => course.id === summary.courseId)?.name}{" "}
              <span>·</span> {summary.academicPeriod} <span>·</span>{" "}
              {summary.examType}
            </p>
          </div>
          <ChevronRight className="row-chevron" size={19} aria-hidden="true" />
        </Link>
      ))}
    </div>
  );
}

export function SummaryCourses({ data }: { data: EducationData }) {
  const courseIds = new Set(data.summaries.map((summary) => summary.courseId));
  return (
    <div className="panel resource-list">
      {data.courses.filter(course => courseIds.has(course.id)).map((course) => {
        const { id } = course;
        return (
          <Link className="resource-row" to={`/courses/${id}`} key={id}>
            <CourseIcon course={course} />
            <div className="row-copy">
              <h3>{course.name}</h3>
              <p>{courseMetadata(course, data)}</p>
            </div>
            <ChevronRight
              className="row-chevron"
              size={19}
              aria-hidden="true"
            />
          </Link>
        );
      })}
    </div>
  );
}

export function DateTile({ startsAt }: { startsAt: string }) {
  return (
    <span className="date-tile">
      <strong>{eventDay(startsAt)}</strong>
      <span>{eventMonth(startsAt)}</span>
    </span>
  );
}

export function EventRows({ events, showDate = false }: { events: AcademicEvent[]; showDate?: boolean }) {
  return events.map((event) => (
    <Link
      key={event.id}
      to={`/study-clubs/${event.id}`}
      className={`resource-row${event.type === "Responsi" ? " responsi-event" : ""}`}
    >
      {showDate && <DateTile startsAt={event.startsAt} />}
      <div className="row-copy">
        <h3>{event.title}</h3>
        <p>
          <time dateTime={event.startsAt}>{eventTime(event.startsAt)} WIB</time> · {eventLocation(event)}
        </p>
      </div>
      <ChevronRight className="row-chevron" size={18} aria-hidden="true" />
    </Link>
  ));
}

export function EventList({ events }: { events: AcademicEvent[] }) {
  return (
    <div className="panel resource-list event-list">
      <EventRows events={events} showDate />
    </div>
  );
}

export function EmptyState({
  icon: Icon = BookOpen,
  title,
  children,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state panel">
      <IconTile icon={Icon} />
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}

export function RecordingList({
  events,
  courses,
  videos = [],
}: {
  events: AcademicEvent[];
  courses: Course[];
  videos?: CourseVideo[];
}) {
  const recordings = events.filter((event) =>
    youtubeEmbedUrl(event.recordingUrl),
  );
  if (!recordings.length && !videos.length)
    return (
      <EmptyState icon={Video} title="Recordings are on their way">
        Published Study Club and Responsi recordings will appear here when available.
      </EmptyState>
    );
  return (
    <div className="panel resource-list">
      {videos.map((video) => (
        <Link
          to={`/videos?video=${video.id}`}
          key={`video-${video.id}`}
          className="resource-row"
        >
          <span className="video-tile">
            <Play size={23} aria-hidden="true" />
          </span>
          <div className="row-copy">
            <h3>{video.title}</h3>
            <p>
              {courses.find((course) => course.id === video.courseId)?.name}
              {video.tutor?.trim() ? ` · Tutor: ${video.tutor.trim()}` : " · Video"}
            </p>
          </div>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      ))}
      {recordings.map((event) => (
        <Link
          to={`/videos?event=${event.id}`}
          key={`event-${event.id}`}
          className="resource-row"
        >
          <span className="video-tile">
            <Play size={23} aria-hidden="true" />
          </span>
          <div className="row-copy">
            <h3>{event.title}</h3>
            <p>
              {courses.find((course) => course.id === event.courseId)?.name} ·{" "}
              {event.type}
              {event.lecturer?.trim() ? ` · Lecturer: ${event.lecturer.trim()}` : ""}
            </p>
          </div>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      ))}
    </div>
  );
}

export function Breadcrumb({
  items,
}: {
  items: { label: string; to?: string }[];
}) {
  usePageTitle(items[items.length - 1].label);
  return (
    <nav aria-label="Breadcrumb" className="breadcrumb">
      <ol>
        <li>
          <Link to="/">Home</Link>
        </li>
        {items.map((item, index) => (
          <li key={index}>
            <ChevronRight size={14} aria-hidden="true" />
            {item.to ? (
              <Link to={item.to}>{item.label}</Link>
            ) : (
              <span aria-current="page">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function ExternalAction({
  url,
  children,
}: {
  url?: string;
  children: ReactNode;
}) {
  const safeUrl = safeExternalUrl(url);
  return safeUrl ? (
    <a
      className="button primary"
      href={safeUrl}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
      <ArrowRight size={17} aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  ) : null;
}

export { BookOpen, CalendarDays, FileText, Video };
