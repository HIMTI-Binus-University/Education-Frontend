import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import AppOpening from "../app-opening";
import AnnouncementPopup from "../announcement-popup";
import ThemeToggle from "../theme-toggle";

const links = [
  { to: "/", label: "Home" },
  { to: "/courses", label: "Courses" },
  { to: "/study-clubs", label: "Schedule" },
  { to: "/videos", label: "Videos" },
];

function Brand() {
  return (
    <Link to="/" className="brand" aria-label="HIMTI Education home">
      <img
        data-himti-brand-target
        src="/logo-himti.png"
        alt=""
        width="44"
        height="44"
      />
      <span>
        <strong>HIMTI BINUS</strong>
        <span>Education</span>
      </span>
    </Link>
  );
}

export default function SiteLayout() {
  const [introDone, setIntroDone] = useState(false);
  const finishIntro = useCallback(() => setIntroDone(true), []);
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const navigationRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    window.scrollTo?.({ top: 0, left: 0, behavior: "instant" });
  }, [location.pathname]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (navigationRef.current?.contains(document.activeElement)) {
          menuButtonRef.current?.focus();
        }
        setMenuOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const isHome = location.pathname === "/";

  return (
    <div className={`site-shell${isHome ? " is-home" : ""}`}>
      <AppOpening onComplete={finishIntro} />
      {introDone && <AnnouncementPopup />}
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <Brand />
        <nav
          ref={navigationRef}
          id="main-navigation"
          aria-label="Main navigation"
          className={menuOpen ? "main-nav is-open" : "main-nav"}
        >
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/"}
              onClick={() => {
                setMenuOpen(false);
                if (menuOpen) menuButtonRef.current?.focus();
              }}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        <ThemeToggle />
        <button
          ref={menuButtonRef}
          className="menu-toggle"
          type="button"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          aria-controls="main-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X size={23} /> : <Menu size={23} />}
        </button>
      </header>
      <main id="main" tabIndex={-1}>
        <div
          key={location.pathname}
          className={`page-transition${isHome ? " home-page-transition" : ""}`}
        >
          <Outlet />
        </div>
      </main>
      {!isHome && (
        <footer className="site-footer">
          <div className="footer-inner">
            <Brand />
            <nav aria-label="Footer navigation">
              {links.map((link) => (
                <Link key={link.to} to={link.to}>
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
        </footer>
      )}
    </div>
  );
}
