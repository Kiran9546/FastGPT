import React, { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useAppContext } from "../context/AppContext";
import { assets } from "../assets/assets";
import AmbientBackground from "../components/fx/AmbientBackground";

const Loading = ({ message, fullscreen = false }) => {
  const { navigate, fetchUser } = useAppContext();
  const { pathname } = useLocation();

  /*
   * This component doubles as a plain in-page spinner (Credits, Community),
   * so the post-checkout redirect must only run on the /loading route that
   * Stripe sends the user back to. Otherwise every slow page load would
   * bounce the user to the chat after 8 seconds.
   */
  const isPaymentReturn = pathname === "/loading";

  useEffect(() => {
    if (!isPaymentReturn) return;

    // The Stripe webhook that adds the credits lands a moment after the
    // redirect, so wait before refreshing the user.
    const timeout = setTimeout(async () => {
      await fetchUser();
      navigate("/");
    }, 8000);

    return () => clearTimeout(timeout);
  }, [isPaymentReturn, fetchUser, navigate]);

  const label =
    message || (isPaymentReturn ? "Confirming your payment..." : "Loading...");

  return (
    <div
      role="status"
      aria-live="polite"
      className={`relative flex w-full flex-col items-center justify-center gap-6 ${
        fullscreen
          ? "theme-dark h-dvh min-h-screen overflow-hidden text-white"
          : "text-ws-text h-full min-h-[60vh]"
      }`}
    >
      {fullscreen && <AmbientBackground />}

      <div className="essential-motion animate-fade-in relative">
        <div className="orbit">
          <div className="orbit-ring orbit-ring-a" />
          <div className="orbit-ring orbit-ring-b" />
          <img src={assets.logo} alt="" className="orbit-core" />
        </div>
      </div>

      <p className="animate-fade-up text-ws-muted relative text-sm">{label}</p>
    </div>
  );
};

export default Loading;
