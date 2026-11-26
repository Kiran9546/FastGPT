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
import { Toaster } from "react-hot-toast";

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
        <div className="animate-page-in">
          <ResetPassword />
        </div>
      </>
    );
  }

  if (!user) {
    // /login and /register share one page so switching tabs keeps the form.
    const pageKey = pathname === "/register" ? "/login" : pathname;

    return (
      <>
        {toaster}
        <div key={pageKey} className="animate-page-in">
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login mode="login" />} />
            <Route path="/register" element={<Login mode="register" />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </div>
      </>
    );
  }

  return (
    <>
      {toaster}

      {/* The workspace is calm by design: the 3D scenes live on the public
          pages, here the content gets the attention. */}
      <div className="bg-ws-bg text-ws-text relative flex h-dvh w-full overflow-hidden">
        {!isMenuOpen && (
          <button
            type="button"
            onClick={() => setIsMenuOpen(true)}
            aria-label="Open menu"
            className="icon-btn surface absolute top-3 left-3 z-20 h-10 w-10 md:hidden"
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
        <div className="animate-workspace-in relative z-[1] flex min-w-0 flex-1">
          <main key={pathname} className="animate-page-in flex min-w-0 flex-1">
            <Routes>
              <Route
                path="/"
                element={<ChatBox sidebarCollapsed={sidebarCollapsed} />}
              />
              <Route path="/credits" element={<Credits />} />
              <Route path="/community" element={<Community />} />
              <Route path="/account" element={<Account />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </div>
    </>
  );
};

export default App;
