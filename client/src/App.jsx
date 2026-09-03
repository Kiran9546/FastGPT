import React, { useState } from "react";
import Sidebar from "./components/Sidebar";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import ChatBox from "./components/ChatBox";
import Credits from "./pages/Credits";
import Community from "./pages/Community";
import { assets } from "./assets/assets";
import "./assets/prism.css";
import Loading from "./pages/Loading";
import { useAppContext } from "./context/AppContext";
import Login from "./pages/Login";
import { Toaster } from "react-hot-toast";

const App = () => {
  const { user, loadingUser } = useAppContext();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { pathname } = useLocation();

  // Stripe sends the user back here after checkout.
  if (pathname === "/loading") return <Loading />;

  /*
   * While the stored token is being validated, show the spinner instead of
   * flashing the login form at an already-authenticated user.
   */
  if (loadingUser) return <Loading message="Signing you in..." />;

  return (
    <>
      <Toaster position="top-center" />

      {!isMenuOpen && user && (
        <img
          src={assets.menu_icon}
          className="absolute top-3 left-3 z-20 h-8 w-8 cursor-pointer not-dark:invert md:hidden"
          onClick={() => setIsMenuOpen(true)}
          alt="Open menu"
        />
      )}

      {user ? (
        <div className="from-[#242124] to-[#000000] dark:bg-gradient-to-b dark:text-white">
          <div className="flex h-screen w-screen">
            <Sidebar isMenuOpen={isMenuOpen} setIsMenuOpen={setIsMenuOpen} />
            <Routes>
              <Route path="/" element={<ChatBox />} />
              <Route path="/credits" element={<Credits />} />
              <Route path="/community" element={<Community />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </div>
      ) : (
        <div className="flex h-screen w-screen items-center justify-center bg-gradient-to-b from-[#242124] to-[#000000]">
          <Login />
        </div>
      )}
    </>
  );
};

export default App;
