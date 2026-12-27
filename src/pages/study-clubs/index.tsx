import { find } from "linkifyjs";
import { useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Clock,
  MapPin,
  Users,
  ArrowLeft,
  Video,
  ArrowUpRight,
  Globe,
} from "lucide-react";
import DataBoundary, { NotFound } from "../../components/data-boundary";
import {
  Breadcrumb,
  EmptyState,
  DateTile,
  EventRows,
  ExternalAction,
} from "../../components/resources";
import { eventDate, eventDateKey, eventTime } from "../../utils/date";
import { useNow } from "../../hooks/use-now";
import { eventLocation, isOnline, safeExternalUrl, youtubeEmbedUrl, type AcademicEvent } from "../../data/education";

const cellLimit = 2;

const monthLabel = (year: number, month: number) =>
  new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month, 1)));

export default function SchedulePage() {
  const [params, setParams] = useSearchParams();
  const today = eventDateKey(new Date(useNow()).toISOString());
  const parsedMonth = params.get("month");
  const validMonth =
    parsedMonth &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(parsedMonth) &&
    Number(parsedMonth.slice(0, 4)) >= 1900 &&
    Number(parsedMonth.slice(0, 4)) <= 2100;
  const year = validMonth ? Number(parsedMonth.slice(0, 4)) : Number(today.slice(0, 4));
  const month = validMonth ? Number(parsedMonth.slice(5)) - 1 : Number(today.slice(5, 7)) - 1;
  const agendaTitle = useRef<HTMLHeadingElement>(null);
  const selectedButton = useRef<HTMLButtonElement>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const type = params.get("type") ?? "";
  const courseId = params.get("course") ?? "";
  const regionId = params.get("region") ?? "";
  const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
  const offset = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const changeMonth = (delta: number) => {
    const date = new Date(Date.UTC(year, month + delta, 1));
    const next = new URLSearchParams(params);
    next.set(
      "month",
      `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`,
    );
    setParams(next);
    setSelectedDay(null);
  };
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
    setSelectedDay(null);
  };

  return (
    <DataBoundary>
      {(data) => {
        const byDay = new Map<number, AcademicEvent[]>();
        const chronological = [...data.events].sort(
          (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt),
        );
        for (const event of chronological) {
          if (type && event.type !== type) continue;
          if (courseId && event.courseId !== courseId) continue;
          if (regionId && event.regionId !== regionId && !isOnline(event)) continue;
          const key = eventDateKey(event.startsAt);
          if (!key.startsWith(monthKey)) continue;
          const day = Number(key.slice(8));
          if (!byDay.has(day)) byDay.set(day, []);
          byDay.get(day)!.push(event);
        }
        const selectedSessions = selectedDay ? byDay.get(selectedDay) : undefined;
        return (
          <div className="page-content">
            <Breadcrumb items={[{ label: "Schedule" }]} />
            <div className="page-heading">
              <h1>Make time to learn together.</h1>
              <p>
                Your calendar for Study Clubs and Responsi sessions. All times
                in WIB (UTC+7).
              </p>
            </div>
            <div className="schedule-toolbar">
              <div
                className="segmented"
                role="group"
                aria-label="Event type"
                data-active-index={["", "Study Club", "Responsi"].indexOf(type)}
              >
                {["", "Study Club", "Responsi"].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={type === value}
                    onClick={() => update("type", value)}
                  >
                    {value || "All sessions"}
                  </button>
                ))}
              </div>
              <div className="schedule-filters">
                <label className="select-field">
                  <span className="sr-only">Filter events by region</span>
                  <select
                    value={regionId}
                    onChange={(event) => update("region", event.target.value)}
                    aria-describedby="region-help"
                  >
                    <option value="">All regions</option>
                    {data.regions.map((region) => (
                      <option key={region.id} value={region.id}>{region.name}</option>
                    ))}
                  </select>
                </label>
                <span className="sr-only" id="region-help">Online sessions appear in every region.</span>
                <label className="select-field">
                  <span className="sr-only">Filter events by course</span>
                  <select
                    value={courseId}
                    onChange={(event) => update("course", event.target.value)}
                  >
                    <option value="">All courses</option>
                    {data.courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
            <div className="schedule-layout">
              <section className="calendar panel" aria-label="Session calendar">
                <div className="calendar-top">
                  <h2 aria-live="polite">{monthLabel(year, month)}</h2>
                  <div>
                    <button
                      className="icon-button"
                      aria-label="Previous month"
                      onClick={() => changeMonth(-1)}
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <button
                      className="icon-button"
                      aria-label="Next month"
                      onClick={() => changeMonth(1)}
                    >
                      <ChevronRight size={20} />
                    </button>
                  </div>
                </div>
                <div className="calendar-grid">
                  <div className="calendar-weekdays">
                    {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
                      (day) => (
                        <span key={day}>{day}</span>
                      ),
                    )}
                  </div>
                  <div className="calendar-days">
                    {Array.from({ length: offset }, (_, index) => (
                      <span key={`empty-${index}`} />
                    ))}
                    {Array.from({ length: days }, (_, index) => {
                      const day = index + 1;
                      const sessions = byDay.get(day) ?? [];
                      const isToday = today === `${monthKey}-${String(day).padStart(2, "0")}`;
                      return (
                        <button
                          type="button"
                          key={day}
                          ref={selectedDay === day ? selectedButton : undefined}
                          className={`calendar-day${selectedDay === day ? " selected" : ""}${sessions.length ? " has-event" : ""}${isToday ? " is-today" : ""}`}
                          aria-current={isToday ? "date" : undefined}
                          aria-label={`${day} ${monthLabel(year, month)}${sessions.length ? `, ${sessions.length} ${sessions.length === 1 ? "session" : "sessions"}` : ", no sessions"}`}
                          aria-controls="session-agenda"
                          aria-pressed={selectedDay === day}
                          onClick={() => {
                            const opening = selectedDay !== day;
                            setSelectedDay(opening ? day : null);
                            if (opening && window.innerWidth <= 1150) {
                              agendaTitle.current?.focus();
                            }
                          }}
                        >
                          <span>{day}</span>
                          {sessions.slice(0, cellLimit).map((event) => (
                            <span
                              className={`calendar-event ${event.type === "Responsi" ? "responsi-event" : ""}`}
                              key={event.id}
                              title={`${eventTime(event.startsAt)} WIB · ${event.title} · ${eventLocation(event)}`}
                            >
                              <time dateTime={event.startsAt}>{eventTime(event.startsAt)}</time> {event.title}
                            </span>
                          ))}
                          {sessions.length > cellLimit && (
                            <span className="calendar-more">+{sessions.length - cellLimit} more</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="calendar-legend">
                  {today.startsWith(monthKey) && (
                    <span>
                      <i className="today-dot" />
                      Today
                    </span>
                  )}
                  <span>
                    <i />
                    Study Club
                  </span>
                  <span>
                    <i className="responsi-dot" />
                    Responsi
                  </span>
                </div>
              </section>
              <section
                id="session-agenda"
                className="schedule-agenda"
                aria-labelledby="agenda-title"
              >
                <div className="agenda-heading">
                  <h2 id="agenda-title" ref={agendaTitle} tabIndex={-1} aria-live="polite">
                    {selectedDay
                      ? `${selectedDay} ${monthLabel(year, month)}`
                      : "This month's sessions"}
                  </h2>
                  {selectedDay && (
                    <button
                      className="text-link"
                      onClick={() => {
                        selectedButton.current?.focus();
                        setSelectedDay(null);
                      }}
                    >
                      Show month
                    </button>
                  )}
                </div>
                {selectedSessions ? (
                  <div className="panel event-list">
                    <EventRows events={selectedSessions} />
                  </div>
                ) : !selectedDay && byDay.size ? (
                  <div key={params.toString()} className="panel event-list month-agenda">
                    {Array.from(byDay, ([day, sessions]) => (
                      <div className="agenda-day" key={day}>
                        <h3 aria-label={eventDate(sessions[0].startsAt)}>
                          <DateTile startsAt={sessions[0].startsAt} />
                        </h3>
                        <div>
                          <EventRows events={sessions} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    icon={CalendarDays}
                    title="No sessions on the calendar"
                  >
                    Choose another date or month. New sessions will appear when
                    they are published.
                  </EmptyState>
                )}
              </section>
            </div>
          </div>
        );
      }}
    </DataBoundary>
  );
}

const sites: Record<string, string> = {
  "drive.google.com": "Google Drive",
  "docs.google.com": "Google Docs",
  "forms.gle": "Google Forms",
  "meet.google.com": "Google Meet",
  "youtube.com": "YouTube",
  "youtu.be": "YouTube",
};

function SessionDescription({ text }: { text: string }) {
  const parts = [];
  let cursor = 0;
  for (const match of find(text, "url", { defaultProtocol: "https" })) {
    const href = safeExternalUrl(match.href);
    if (!href) continue;
    const host = new URL(href).hostname.replace(/^www\./, "");
    const label = /(^|\.)himti(binus)?\.(or\.id|id|link|com|org)$/.test(host)
      ? "HIMTI"
      : sites[host] ?? host;
    parts.push(text.slice(cursor, match.start),
      <a key={match.start} className="session-chip" href={href} target="_blank" rel="noopener noreferrer" title={host}>
        <span>{label}</span><ArrowUpRight size={16} aria-hidden="true" />
      </a>,
    );
    cursor = match.end;
  }
  return <p>{parts}{text.slice(cursor)}</p>;
}

export function EventPage() {
  const { eventId } = useParams();
  const now = useNow();

  return (
    <DataBoundary>
      {(data) => {
        const event = data.events.find((item) => item.id === eventId);
        if (!event) return <NotFound subject="Event" />;
        const course = data.courses.find((item) => item.id === event.courseId);
        const hasEnded = Date.parse(event.endsAt) <= now;
        const hasDescription = Boolean(event.description.trim());
        const LocationIcon = isOnline(event) ? Globe : MapPin;
        return (
          <div className="page-content event-page">
            <Breadcrumb
              items={[
                { label: "Schedule", to: "/study-clubs" },
                { label: event.title },
              ]}
            />
            <Link
              to={`/study-clubs?month=${eventDateKey(event.startsAt).slice(0, 7)}`}
              className="text-link back-link"
            >
              <ArrowLeft size={17} />
              Back to schedule
            </Link>
            <header className="page-heading">
              <p className="context-label">
                {event.type}
                {isOnline(event) && " · Online"}
              </p>
              <h1>{event.title}</h1>
              <Link className="text-link" to={`/courses/${event.courseId}`}>
                {course?.name}
                <ChevronRight size={16} />
              </Link>
            </header>
            <div className="event-detail-layout">
              <section className="panel event-description">
                <h2>{hasDescription ? "About this session" : hasEnded ? "Course materials" : "Before you join"}</h2>
                {hasDescription && <SessionDescription text={event.description} />}
                {!hasEnded && (
                  <>
                    {hasDescription && <h3>Before you join</h3>}
                    <p>
                      Revisit the course summaries and bring the questions you
                      would like to discuss.
                    </p>
                  </>
                )}
                <Link
                  className="button secondary"
                  to={`/courses/${event.courseId}`}
                >
                  Read course materials
                </Link>
              </section>
              <aside className="panel event-facts">
                <h2>Session details</h2>
                <dl>
                  <div>
                    <CalendarDays size={20} aria-hidden="true" />
                    <dt>Date</dt>
                    <dd>{eventDate(event.startsAt)}</dd>
                  </div>
                  <div>
                    <Clock size={20} aria-hidden="true" />
                    <dt>Time</dt>
                    <dd>
                      {eventTime(event.startsAt)}–{eventTime(event.endsAt)} WIB
                      {eventDateKey(event.endsAt) !== eventDateKey(event.startsAt) &&
                        `, ends ${eventDate(event.endsAt)}`}
                    </dd>
                  </div>
                  <div>
                    <LocationIcon size={20} aria-hidden="true" />
                    <dt>Location</dt>
                    <dd>{eventLocation(event)}</dd>
                  </div>
                  {event.quota !== undefined && (
                    <div>
                      <Users size={20} aria-hidden="true" />
                      <dt>Capacity</dt>
                      <dd>{event.quota} participants (informational)</dd>
                    </div>
                  )}
                </dl>
                {hasEnded ? (
                  <p className="helper-copy">
                    This {event.type} session has ended.
                  </p>
                ) : (
                  <div className="event-actions">
                    {event.registrationUrl ? (
                      <ExternalAction url={event.registrationUrl}>
                        Register
                      </ExternalAction>
                    ) : (
                      <p className="helper-copy">
                        Registration link isn’t available yet.
                      </p>
                    )}
                    {event.meetingUrl ? (
                      <ExternalAction url={event.meetingUrl}>
                        Join meeting
                      </ExternalAction>
                    ) : isOnline(event) && (
                      <p className="helper-copy">
                        Meeting link isn’t available yet.
                      </p>
                    )}
                  </div>
                )}
                {youtubeEmbedUrl(event.recordingUrl) && (
                  <Link
                    to={`/videos?event=${event.id}`}
                    className="button secondary"
                  >
                    <Video size={18} />
                    Watch recording
                  </Link>
                )}
              </aside>
            </div>
          </div>
        );
      }}
    </DataBoundary>
  );
}
