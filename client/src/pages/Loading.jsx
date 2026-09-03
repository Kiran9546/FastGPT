import React, { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useAppContext } from "../context/AppContext";

const Loading = ({ message }) => {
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

  return (
    <div className="flex h-full min-h-screen w-full flex-col items-center justify-center gap-4 bg-gradient-to-b from-[#531B81] to-[#29184B] text-white">
      <div className="h-10 w-10 animate-spin rounded-full border-3 border-white border-t-transparent"></div>
      <p className="text-sm text-white/70">
        {message || (isPaymentReturn ? "Confirming your payment..." : "Loading...")}
      </p>
    </div>
  );
};

export default Loading;
