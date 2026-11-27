import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { prefersReducedMotion } from "../../fx/motion";

// Matches --animate-page-out in index.css.
const EXIT_MS = 140;

/*
 * Route transitions for the existing <Routes> tree.
 *
 * When the page changes, the outgoing page stays on screen for a short fade
 * and only then is the router asked to render the new location, which
 * settles in with .animate-page-in. Routing itself is untouched: every
 * navigation (links, navigate(), back/forward) still goes through React
 * Router, this only delays which location the <Routes> below renders.
 *
 * pageKey(pathname) decides what counts as "another page", so paths that
 * share a screen (for example /login and /register) switch in place, and
 * same-page changes (a #hash on the landing page) never animate.
 *
 * children is a render function that receives the location to render.
 */
const PageTransition = ({
  pageKey = (path) => path,
  className = "",
  children,
}) => {
  const location = useLocation();
  const targetKey = pageKey(location.pathname);

  const [shown, setShown] = useState({ key: targetKey, location });
  const leaving = targetKey !== shown.key;

  useEffect(() => {
    if (targetKey === shown.key) {
      // Same page: follow the location (search, hash, state) immediately.
      if (location !== shown.location) setShown({ key: targetKey, location });
      return;
    }

    const swap = () => {
      setShown({ key: targetKey, location });
      // Window-scrolled pages (landing, auth) start the next page at the top
      // unless the link points at a section.
      if (!location.hash) window.scrollTo({ top: 0, behavior: "instant" });
    };

    if (prefersReducedMotion()) {
      swap();
      return;
    }
    const timer = setTimeout(swap, EXIT_MS);
    return () => clearTimeout(timer);
  }, [targetKey, location, shown]);

  return (
    <div
      key={shown.key}
      className={`${leaving ? "animate-page-out pointer-events-none" : "animate-page-in"} ${className}`}
    >
      {children(shown.location)}
    </div>
  );
};

export default PageTransition;
