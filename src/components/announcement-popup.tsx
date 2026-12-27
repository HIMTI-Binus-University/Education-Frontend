import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Megaphone, X } from "lucide-react";
import { useEducationData } from "../api/education/queries";
import { safeExternalUrl } from "../data/education";

const storageKey = "himti-education-dismissed-announcement";

function lastDismissed() {
  try {
    return sessionStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

export default function AnnouncementPopup() {
  const { data } = useEducationData();
  const [dismissed, setDismissed] = useState(lastDismissed);
  const dialog = useRef<HTMLDialogElement>(null);
  const announcement = data?.announcement;
  const href = announcement && safeExternalUrl(announcement.link);
  const key = JSON.stringify([announcement?.text, href]);
  const visible = Boolean(href && key !== dismissed);

  useEffect(() => {
    const element = dialog.current;
    if (!element || !visible) return;
    element.showModal();
    return () => element.close();
  }, [visible]);

  if (!visible || !announcement || !href) return null;

  function dismiss() {
    setDismissed(key);
    try {
      sessionStorage.setItem(storageKey, key);
    } catch {
      // The shared layout retains dismissal during navigation without storage.
    }
  }

  return (
    <dialog
      ref={dialog}
      className="announcement-popup"
      aria-labelledby="announcement-title"
      aria-describedby="announcement-message"
      onCancel={dismiss}
      onClick={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <div>
        <header>
          <Megaphone size={22} aria-hidden="true" />
          <h2 id="announcement-title">Announcement</h2>
          <button type="button" className="icon-button" aria-label="Close announcement" onClick={dismiss}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <p id="announcement-message">{announcement.text}</p>
        <a className="button primary" href={href} target="_blank" rel="noopener noreferrer" onClick={dismiss}>
          View details <ArrowUpRight size={18} aria-hidden="true" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </div>
    </dialog>
  );
}
