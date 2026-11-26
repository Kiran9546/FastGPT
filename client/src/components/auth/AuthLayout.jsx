import { Link } from "react-router-dom";
import { assets } from "../../assets/assets";
import { usePointerParallax } from "../../fx/motion";
import AuthBackground from "./AuthBackground";

/*
 * Single-column auth screen (forgot / reset password): the same animated
 * backdrop and layered card as sign-in, centred.
 *
 * As on the sign-in page, the card itself never moves with the pointer -
 * only the plates behind it - so clicks always land where you aim.
 */
const AuthLayout = ({ children }) => {
  const sceneRef = usePointerParallax();

  return (
    <div
      ref={sceneRef}
      className="theme-dark bg-ink-950 relative flex min-h-[100svh] w-full items-center justify-center overflow-hidden px-5 py-10 text-white"
    >
      <AuthBackground />

      <div className="relative w-full max-w-[440px] [perspective:1400px]">
        <Link
          to="/"
          aria-label="FastGPT home"
          className="mb-8 flex justify-center"
        >
          <img src={assets.logo_full} alt="FastGPT" className="h-8 w-auto" />
        </Link>

        <div className="animate-card-in relative [transform-style:preserve-3d]">
          <div
            aria-hidden="true"
            className="bg-ink-800/70 absolute inset-0 rounded-[1.75rem] border border-white/[0.06]"
            style={{
              transform:
                "translate3d(calc(var(--px, 0) * -16px), calc(18px + var(--py, 0) * -12px), -60px) scale(0.94)",
              transition: "transform 1.1s cubic-bezier(0.16, 1, 0.3, 1)",
            }}
          />
          <div
            aria-hidden="true"
            className="bg-ink-800/80 absolute inset-0 rounded-[1.75rem] border border-white/[0.07]"
            style={{
              transform:
                "translate3d(calc(var(--px, 0) * -8px), calc(9px + var(--py, 0) * -6px), -30px) scale(0.97)",
              transition: "transform 1.1s cubic-bezier(0.16, 1, 0.3, 1)",
            }}
          />

          <div className="bg-ink-850/95 relative rounded-[1.75rem] border border-white/10 p-6 shadow-[0_50px_100px_-40px_rgba(0,0,0,0.95),0_0_0_1px_rgba(255,255,255,0.02),inset_0_1px_0_rgba(255,255,255,0.08)] sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-8 top-0 h-px"
              style={{
                background:
                  "linear-gradient(90deg, transparent, rgba(196,161,255,0.8) calc(50% + var(--px, 0) * 30%), transparent)",
              }}
            />
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
