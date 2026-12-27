import { useSearchParams, Link } from "react-router-dom";
import { Play, UserRound, Video } from "lucide-react";
import DataBoundary from "../../components/data-boundary";
import { Breadcrumb, EmptyState } from "../../components/resources";
import { eventDate } from "../../utils/date";
import { youtubeEmbedUrl } from "../../data/education";

// The player sits above the list, so choosing a lower card must bring it into view.
const showPlayer = (player: HTMLElement | null) =>
  player?.scrollIntoView?.({ block: "nearest" });

export default function VideosPage() {
  const [params, setParams] = useSearchParams();
  const courseId = params.get("course") ?? "";
  const eventId = params.get("event");
  const videoId = params.get("video");
  return (
    <DataBoundary>
      {(data) => {
        const standaloneVideos = (data.videos ?? []).filter(
          (video) => !courseId || video.courseId === courseId,
        );
        const recordings = data.events.filter(
          (event) =>
            youtubeEmbedUrl(event.recordingUrl) &&
            (!courseId || event.courseId === courseId),
        );
        const selectedVideo = standaloneVideos.find(
          (video) => video.id === videoId,
        );
        const selectedEvent = selectedVideo
          ? undefined
          : recordings.find((event) => event.id === eventId);
        const hasAny = standaloneVideos.length > 0 || recordings.length > 0;

        return (
          <div className="page-content">
            <Breadcrumb items={[{ label: "Videos" }]} />
            <div className="page-heading">
              <h1>Missed it? Revisit it.</h1>
              <p>
                Watch tutor videos and available recordings from Study Clubs and
                Responsi, connected to your courses.
              </p>
            </div>
            <div className="filter-bar">
              <div className="filter-intro">
                <Video size={21} aria-hidden="true" />
                <span>Videos &amp; recordings</span>
              </div>
              <label className="select-field">
                <span className="sr-only">Filter recordings by course</span>
                <select
                  value={courseId}
                  onChange={(event) => {
                    const next = new URLSearchParams();
                    if (event.target.value)
                      next.set("course", event.target.value);
                    setParams(next);
                  }}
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
            {selectedVideo && (
              <section key={selectedVideo.id} ref={showPlayer} className="recording-player panel">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${selectedVideo.youtubeVideoId}`}
                  title={`${selectedVideo.title} video`}
                  allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
                <div>
                  <h2>{selectedVideo.title}</h2>
                  <p>
                    {data.courses.find(
                      (course) => course.id === selectedVideo.courseId,
                    )?.name}
                    {selectedVideo.tutor?.trim()
                      ? ` · Tutor: ${selectedVideo.tutor.trim()}`
                      : ""}
                  </p>
                  <div className="player-links">
                    <Link
                      className="text-link"
                      to={`/courses/${selectedVideo.courseId}`}
                    >
                      Open course
                    </Link>
                  </div>
                </div>
              </section>
            )}
            {selectedEvent && (
              <section key={selectedEvent.id} ref={showPlayer} className="recording-player panel">
                <iframe
                  src={youtubeEmbedUrl(selectedEvent.recordingUrl)!}
                  title={`${selectedEvent.title} recording`}
                  allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
                <div>
                  <h2>{selectedEvent.title}</h2>
                  <p>
                    {selectedEvent.type} · {eventDate(selectedEvent.startsAt)}
                    {selectedEvent.lecturer?.trim()
                      ? ` · Lecturer: ${selectedEvent.lecturer.trim()}`
                      : ""}
                  </p>
                  <div className="player-links">
                    <Link
                      className="text-link"
                      to={`/courses/${selectedEvent.courseId}`}
                    >
                      Open course
                    </Link>
                    <Link
                      className="text-link"
                      to={`/study-clubs/${selectedEvent.id}`}
                    >
                      Session details
                    </Link>
                  </div>
                </div>
              </section>
            )}
            {hasAny ? (
              <div className="video-grid">
                {standaloneVideos.map((video) => (
                  <button
                    className="recording-card panel"
                    key={`video-${video.id}`}
                    aria-pressed={selectedVideo?.id === video.id}
                    onClick={() => {
                      const next = new URLSearchParams(params);
                      next.delete("event");
                      next.set("video", video.id);
                      setParams(next);
                    }}
                  >
                    <span className="video-cover">
                      <Play size={26} aria-hidden="true" />
                      <span>{video.tutor?.trim() ? "Tutor video" : "Video"}</span>
                    </span>
                    <span className="recording-copy">
                      <strong>{video.title}</strong>
                      <span>
                        {
                          data.courses.find(
                            (course) => course.id === video.courseId,
                          )?.name
                        }
                      </span>
                      {video.tutor?.trim() && (
                        <span className="tutor-credit">
                          <UserRound size={16} aria-hidden="true" />
                          Tutor: {video.tutor.trim()}
                        </span>
                      )}
                    </span>
                  </button>
                ))}
                {recordings.map((event) => (
                  <button
                    className="recording-card panel"
                    key={`event-${event.id}`}
                    aria-pressed={selectedEvent?.id === event.id}
                    onClick={() => {
                      const next = new URLSearchParams(params);
                      next.delete("video");
                      next.set("event", event.id);
                      setParams(next);
                    }}
                  >
                    <span className="video-cover">
                      <Play size={26} aria-hidden="true" />
                      <span>{event.type}</span>
                    </span>
                    <span className="recording-copy">
                      <strong>{event.title}</strong>
                      <span>
                        {
                          data.courses.find(
                            (course) => course.id === event.courseId,
                          )?.name
                        }
                      </span>
                      <span>
                        {eventDate(event.startsAt)}
                        {event.lecturer?.trim()
                          ? ` · Lecturer: ${event.lecturer.trim()}`
                          : ""}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Video}
                title="No recordings available yet"
                action={
                  <Link className="button secondary" to="/study-clubs">
                    Find a session
                  </Link>
                }
              >
                Recordings will appear after a session's YouTube link is
                published.
              </EmptyState>
            )}
          </div>
        );
      }}
    </DataBoundary>
  );
}
