import React, { useCallback, useEffect, useState } from "react";
import Sidebar from "./components/Sidebar";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import ChatBox from "./components/ChatBox";
import Credits from "./pages/Credits";
import Community from "./pages/Community";
import "./assets/prism.css";
import Loading from "./pages/Loading";
import { useAppContext } from "./context/AppContext";
import Login from "./pages/Login";
import Landing from "./pages/Landing";
import Account from "./pages/Account";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import { MenuIcon, SidebarIcon } from "./components/fx/Icons";
import PageTransition from "./components/fx/PageTransition";
import { Toaster } from "react-hot-toast";

// /login and /register are one screen (switching tabs keeps the form), so
// moving between them is not a page transition.
const publicPageKey = (path) => (path === "/register" ? "/login" : path);

const toastOptions = {
  duration: 3500,
  style: {
    background: "#17141f",
    color: "#ece8f5",
    border: "1px solid rgba(255,255,255,0.09)",
    borderRadius: "14px",
    padding: "10px 14px",
    fontSize: "14px",
    boxShadow:
      "inset 0 1px 0 rgba(255,255,255,0.06), 0 18px 40px -16px rgba(0,0,0,0.7)",
  },
  success: { iconTheme: { primary: "#a78bfa", secondary: "#17141f" } },
  error: { iconTheme: { primary: "#f87171", secondary: "#17141f" } },
};

const App = () => {
  const { user, loadingUser } = useAppContext();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { pathname } = useLocation();

  // Desktop sidebar can be collapsed; the choice is remembered.
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem("sidebar") === "collapsed",
  );
  const toggleSidebar = useCallback(
    () => setSidebarCollapsed((value) => !value),
    [],
  );
  useEffect(() => {
    localStorage.setItem("sidebar", sidebarCollapsed ? "collapsed" : "open");
  }, [sidebarCollapsed]);

  // Escape closes the mobile sidebar.
  useEffect(() => {
    if (!isMenuOpen) return;
    const onKey = (e) => e.key === "Escape" && setIsMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isMenuOpen]);

  // Ctrl/Cmd + B shows or hides the sidebar.
  useEffect(() => {
    if (!user) return;
    const onKey = (e) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === "b"
      ) {
        e.preventDefault();
        if (window.matchMedia("(min-width: 768px)").matches) toggleSidebar();
        else setIsMenuOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [user, toggleSidebar]);

  // The canvas behind the page follows whichever surface is showing, so a
  // page fading in never reveals a mismatched (light) background.
  const surface =
    user &&
    !loadingUser &&
    pathname !== "/reset-password" &&
    pathname !== "/loading"
      ? "workspace"
      : "public";
  useEffect(() => {
    document.documentElement.dataset.surface = surface;
  }, [surface]);

  const toaster = <Toaster position="top-center" toastOptions={toastOptions} />;

  // Stripe sends the user back here after checkout.
  if (pathname === "/loading") {
    return (
      <>
        {toaster}
        <Loading fullscreen />
      </>
    );
  }

  /*
   * While the stored token is being validated, show the loader instead of
   * flashing the public pages at an already-authenticated user.
   */
  if (loadingUser) {
    return (
      <>
        {toaster}
        <Loading fullscreen message="Signing you in..." />
      </>
    );
  }

  // A reset link can be opened while signed in (for example on a shared
  // computer), so this page is available either way.
  if (pathname === "/reset-password") {
    return (
      <>
        {toaster}
        <div className="theme-dark bg-ink-950 min-h-svh">
          <div className="animate-page-in">
            <ResetPassword />
          </div>
        </div>
      </>
    );
  }

  if (!user) {
    /*
     * The dark backdrop stays mounted while pages change inside it, so the
     * fade between two pages happens over the same dark canvas.
     */
    return (
      <>
        {toaster}
        <div className="theme-dark bg-ink-950 min-h-svh">
          <PageTransition pageKey={publicPageKey}>
            {(location) => (
              <Routes location={location}>
                <Route path="/" element={<Landing />} />
                <Route path="/login" element={<Login mode="login" />} />
                <Route path="/register" element={<Login mode="register" />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="*" element={<Navigate to="/login" replace />} />
              </Routes>
            )}
          </PageTransition>
        </div>
      </>
    );
  }

  return (
    <>
      {toaster}

      {/* The workspace is calm by design: the 3D scenes live on the public
          pages, here the content gets the attention. */}
      <div className="ws-root bg-ws-bg text-ws-text relative flex h-dvh w-full overflow-hidden">
        {!isMenuOpen && (
          <button
            type="button"
            onClick={() => setIsMenuOpen(true)}
            aria-label="Open menu"
            className="icon-btn surface absolute top-2 left-[calc(0.75rem+env(safe-area-inset-left))] z-20 h-10 w-10 md:hidden"
          >
            <MenuIcon size={20} />
          </button>
        )}

        {sidebarCollapsed && (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Show sidebar"
            data-tip="Show sidebar (Ctrl+B)"
            data-tip-pos="bottom"
            className="icon-btn surface absolute top-2.5 left-3 z-20 hidden h-9 w-9 md:grid"
          >
            <SidebarIcon size={18} />
          </button>
        )}

        <Sidebar
          isMenuOpen={isMenuOpen}
          setIsMenuOpen={setIsMenuOpen}
          collapsed={sidebarCollapsed}
          onToggleCollapsed={toggleSidebar}
        />

        <div
          className={`sidebar-backdrop md:hidden ${isMenuOpen ? "is-open" : ""}`}
          onClick={() => setIsMenuOpen(false)}
          aria-hidden="true"
        />

        {/* Plays once when the workspace first appears after sign-in. */}
        <div className="animate-workspace-in relative z-1 flex min-w-0 flex-1">
          <main className="flex min-w-0 flex-1">
            <PageTransition className="flex min-w-0 flex-1">
              {(location) => (
                <Routes location={location}>
                  <Route
                    path="/"
                    element={<ChatBox sidebarCollapsed={sidebarCollapsed} />}
                  />
                  <Route path="/credits" element={<Credits />} />
                  <Route path="/community" element={<Community />} />
                  <Route path="/account" element={<Account />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              )}
            </PageTransition>
          </main>
        </div>
      </div>
    </>
  );
};

export default App;
