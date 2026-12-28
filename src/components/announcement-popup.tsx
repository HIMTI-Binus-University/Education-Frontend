import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, X } from "lucide-react";
import { useEducationData } from "../api/education/queries";
import { safeExternalUrl } from "../data/education";

const storageKey = "himti-education-dismissed-announcement";

export function AnnouncementHorn() {
  return (
    <svg className="announcement-horn" viewBox="0 0 144 144" aria-hidden="true">
      <g transform="rotate(-18 72 72)">
        <path d="M17 49H48L104 26Q122 10 126 67Q125 122 104 108L48 85H40L47 116Q48 122 41 122H29Q24 122 23 116L17 85Q5 84 5 67Q5 50 17 49Z"
          fill="white" stroke="white" strokeWidth="10" strokeLinejoin="round" />
        <path d="M17 78H38L47 116Q48 122 41 122H29Q24 122 23 116Z" fill="#0c397f" />
        <path d="M24 95H37L38 101H25Z" fill="#438cff" />
        <path d="M41 49Q76 44 107 24V110Q76 90 41 85Z" fill="#398aff" />
        <path d="M41 70Q76 72 107 83V110Q76 90 41 85Z" fill="#0059d6" />
        <path d="M56 54Q73 50 88 43" stroke="#a4d6ff" strokeWidth="5" strokeLinecap="round" />
        <rect x="5" y="49" width="44" height="36" rx="12" fill="#084ab1" />
        <rect x="13" y="49" width="34" height="31" rx="9" fill="#0068e9" />
        <path d="M22 57H35" stroke="#83c3ff" strokeWidth="4" strokeLinecap="round" />
        <rect x="40" y="47" width="9" height="40" rx="4" fill="#ffbf35" />
        <ellipse cx="109" cy="67" rx="18" ry="45" fill="#badeff" />
        <ellipse cx="111" cy="67" rx="13" ry="38" fill="#0b367d" />
        <path d="M99 54Q120 67 99 80Q97 67 99 54Z" fill="#69b3ff" />
      </g>
    </svg>
  );
}

function AnnouncementArt() {
  return (
    <div className="announcement-art" aria-hidden="true">
      <AnnouncementHorn />
      <svg viewBox="0 0 460 162" className="announcement-sparks" fill="#ffb52e">
        <path d="M147 28q2 13 13 14-11 2-13 14-2-12-13-14 11-1 13-14M319 88q3 17 16 18-13 2-16 18-2-16-16-18 14-1 16-18" />
        <path d="M294 32l12-14m-4 31 24-8m-20 26 17 3" stroke="#2378ee" strokeWidth="5" strokeLinecap="round" />
        <circle cx="101" cy="62" r="4" fill="#73afff" />
        <circle cx="370" cy="118" r="4" fill="#73afff" />
      </svg>
    </div>
  );
}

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

  function collapse() {
    const popup = dialog.current;
    const pill = document.getElementById("home-announcement");
    if (!popup?.animate || !pill || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return dismiss();
    }
    if (popup.dataset.closing) return;

    const target = pill.getBoundingClientRect();
    if (!target.width || !target.height || target.top < 0 || target.bottom > window.innerHeight) {
      return dismiss();
    }

    const start = popup.getBoundingClientRect();
    const horn = popup.querySelector(".announcement-horn")?.getBoundingClientRect();
    const icon = pill.querySelector(".announcement-horn")?.getBoundingClientRect();
    if (!horn?.width || !icon?.width) return dismiss();
    const style = getComputedStyle(pill);
    const timing = { duration: 650, easing: "cubic-bezier(.45, 0, .15, 1)", fill: "both" } as const;

    // Keep a non-interactive copy in the dialog's top layer until it matches the link.
    const label = pill.cloneNode(true) as HTMLElement;
    label.removeAttribute("id");
    label.inert = true;
    label.style.width = `${target.width}px`;
    popup.style.setProperty("--card-width", `${popup.clientWidth}px`);
    popup.dataset.closing = "true";
    popup.append(label);
    const flight = popup.animate([
      { left: `${start.x}px`, top: `${start.y}px`, width: `${start.width}px`, height: `${start.height}px` },
      {
        left: `${target.x}px`, top: `${target.y}px`, width: `${target.width}px`, height: `${target.height}px`,
        borderRadius: `${Math.min(parseFloat(style.borderRadius), target.height / 2)}px`,
        backgroundColor: style.backgroundColor, borderColor: style.borderColor, boxShadow: "none",
      },
    ], timing);
    // Both layouts are centered. Move the horn between their relative icon positions.
    const dx = horn.x - start.x + (horn.width - start.width) / 2
      - (icon.x - target.x + (icon.width - target.width) / 2);
    const dy = horn.y - start.y + (horn.height - start.height) / 2
      - (icon.y - target.y + (icon.height - target.height) / 2);
    label.querySelector(".announcement-horn")!.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${horn.width / icon.width})` },
      { transform: `translate(0, ${dy * .2}px) scale(1.2)`, offset: .83 },
      { transform: "none" },
    ], timing);
    flight.oncancel = dismiss;
    flight.onfinish = dismiss;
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
      <div className="announcement-card">
        <AnnouncementArt />
        <button type="button" className="icon-button" aria-label="Close announcement" onClick={collapse}>
          <X size={18} aria-hidden="true" />
        </button>
        <h2 id="announcement-title">Announcement</h2>
        <p id="announcement-message" className={announcement.text.length > 85 ? "long-message" : undefined}>
          {announcement.text}
        </p>
        <a className="button primary" href={href} target="_blank" rel="noopener noreferrer" onClick={dismiss}>
          View details <ArrowUpRight size={18} aria-hidden="true" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </div>
    </dialog>
  );
}
