import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, GraduationCap, Search } from "lucide-react";
import { useNow } from "../../hooks/use-now";
import DataBoundary, { NotFound } from "../../components/data-boundary";
import { courseBadges, courseMetadata, findCourses, resolveCourseBadge } from "../../data/education";
import {
  CalendarDays,
  FileText,
  Video,
  SectionHeading,
  CourseBadgePill,
  CourseCard,
  SummaryList,
  EventList,
  RecordingList,
  Breadcrumb,
  EmptyState,
  CourseIcon,
} from "../../components/resources";

export default function CoursesPage() {
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";
  const contentType = courseBadges.find((badge) => badge === params.get("type"));
  return (
    <DataBoundary>
      {(data) => {
        const courses = findCourses(data.courses, search).filter(
          (course) => !contentType || resolveCourseBadge(course.id, data) === contentType,
        );
        return (
          <div className="page-content">
            <Breadcrumb items={[{ label: "Courses" }]} />
            <div className="page-heading">
              <h1>A place for every course.</h1>
              <p>
                Browse summaries, Study Clubs, and recordings by course or content type.
              </p>
            </div>
            <div className="filter-bar">
              <div className="search-field">
                <Search size={20} aria-hidden="true" />
                <label className="sr-only" htmlFor="course-search">
                  Find a course
                </label>
                <input
                  id="course-search"
                  value={search}
                  onChange={(event) => {
                    const next = new URLSearchParams(params);
                    next.set("q", event.target.value);
                    setParams(next, { replace: true });
                  }}
                  placeholder="Find a course…"
                />
              </div>
              <label className="select-field">
                <span className="sr-only">Content Type</span>
                <select
                  value={contentType ?? ""}
                  onChange={(event) => {
                    const next = new URLSearchParams(params);
                    if (event.target.value) next.set("type", event.target.value);
                    else next.delete("type");
                    setParams(next);
                  }}
                >
                  <option value="">All</option>
                  {courseBadges.map((badge) => (
                    <option key={badge}>{badge}</option>
                  ))}
                </select>
              </label>
            </div>
            <p className="results-caption" role="status">
              {courses.length}{" "}
              {courses.length === 1 ? "course" : "courses"}
            </p>
            {courses.length ? (
              <div className="course-grid directory-grid">
                {courses.map((course) => (
                  <CourseCard
                    course={course}
                    data={data}
                    key={course.id}
                    detailed
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No courses match your filters"
                action={
                  <button
                    className="button secondary"
                    onClick={() => setParams({})}
                  >
                    Clear filters
                  </button>
                }
              >
                Try another course name or content type.
              </EmptyState>
            )}
          </div>
        );
      }}
    </DataBoundary>
  );
}

export function CoursePage() {
  const { courseId } = useParams();
  const now = useNow();
  return (
    <DataBoundary>
      {(data) => {
        const course = data.courses.find((item) => item.id === courseId);
        if (!course) return <NotFound subject="Course" />;
        const summaries = data.summaries.filter(
          (summary) => summary.courseId === course.id,
        );
        const events = data.events.filter(
          (event) => event.courseId === course.id,
        );
        const upcoming = events
          .filter((event) => Date.parse(event.endsAt) > now)
          .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
        const videos = (data.videos ?? []).filter(
          (video) => video.courseId === course.id,
        );
        const badge = resolveCourseBadge(course.id, data);
        return (
          <div className="page-content">
            <Breadcrumb
              items={[
                { label: "Courses", to: "/courses" },
                { label: course.name },
              ]}
            />
            <Link to="/courses" className="text-link back-link">
              <ArrowLeft size={17} />
              Back to courses
            </Link>
            <header className="course-heading">
              <CourseIcon course={course} />
              <div>
                <h1>{course.name}</h1>
                {course.description.trim() && <p>{course.description}</p>}
                <div className="reader-meta course-meta">
                  <span>
                    <GraduationCap size={18} />
                    {courseMetadata(course, data)}
                  </span>
                  <CourseBadgePill badge={badge} />
                </div>
              </div>
            </header>
            <section className="course-section" id="summaries">
              <SectionHeading
                icon={FileText}
                title="Responsi materials"
                description="Read the available summaries for this course."
                to={`/responsi?course=${course.id}`}
                action="Browse summaries"
              />
              {summaries.length ? (
                <SummaryList summaries={summaries} courses={data.courses} />
              ) : (
                <EmptyState title="No summaries published yet">
                  Check back when the first summary for this course is
                  published.
                </EmptyState>
              )}
            </section>
            <div className="home-bottom-grid">
              <section id="sessions">
                <SectionHeading icon={CalendarDays} title="Upcoming sessions" />
                {upcoming.length ? (
                  <EventList events={upcoming} />
                ) : (
                  <EmptyState icon={CalendarDays} title="No upcoming sessions">
                    New Study Club and Responsi sessions will appear here.
                  </EmptyState>
                )}
              </section>
              <section id="recordings">
                <SectionHeading icon={Video} title="Course recordings" />
                <RecordingList
                  events={events}
                  courses={data.courses}
                  videos={videos}
                />
              </section>
            </div>
          </div>
        );
      }}
    </DataBoundary>
  );
}
