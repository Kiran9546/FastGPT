import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { useAppContext } from "../context/AppContext";
import AuthLayout from "../components/auth/AuthLayout";
import Field from "../components/auth/AuthField";
import {
  AlertIcon,
  ArrowRightIcon,
  CheckIcon,
  EyeIcon,
  LockIcon,
} from "../components/fx/Icons";
import { shake } from "../fx/motion";

const MIN_PASSWORD = 8;
const MAX_PASSWORD_BYTES = 72;
const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

// The link carries the token in the URL fragment, which never reaches a server.
const readToken = () => {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const token = params.get("token") || "";
  return TOKEN_PATTERN.test(token) ? token : "";
};

const ResetPassword = () => {
  const { axios, navigate, user, logout } = useAppContext();

  const [token] = useState(readToken);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [status, setStatus] = useState("idle"); // idle | loading | success
  const [error, setError] = useState("");
  const [linkDead, setLinkDead] = useState(false);

  const cardRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  // Take the token out of the address bar and history once it's been read.
  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const errors = {};
  if (password.length < MIN_PASSWORD)
    errors.password = `Use at least ${MIN_PASSWORD} characters`;
  else if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) {
    errors.password = "That password is too long";
  } else if (!password.trim())
    errors.password = "A password can't be only spaces";
  if (confirm !== password) errors.confirm = "Passwords don't match";

  const busy = status === "loading" || status === "success";
  const longEnough = password.length >= MIN_PASSWORD;

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setAttempted(true);
    setError("");

    const first = errors.password
      ? passwordRef
      : errors.confirm
        ? confirmRef
        : null;
    if (first) {
      shake(first.current);
      first.current?.querySelector("input")?.focus();
      return;
    }

    setStatus("loading");
    try {
      const { data } = await axios.post("/api/user/reset-password", {
        token,
        password,
      });
      setStatus("success");
      toast.success(data.message || "Password reset. Please sign in.");
      // A reset signs out every session, including one in this browser.
      if (user) logout(null);
      navigate("/login", { replace: true });
    } catch (err) {
      setStatus("idle");
      const offline = err.request && !err.response;
      const message = offline
        ? "Can't reach the server. Check your connection and try again."
        : err.response?.data?.message ||
          "Something went wrong. Please try again.";
      if (err.response?.status === 400 && /link/i.test(message))
        setLinkDead(true);
      setError(message);
      shake(cardRef.current);
    }
  };

  if (!token || linkDead) {
    return (
      <AuthLayout>
        <div className="flex flex-col items-center text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-amber-300">
            <AlertIcon size={26} />
          </span>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight">
            This link can't be used
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-white/55">
            Reset links work once and expire after 30 minutes. Request a new one
            and use the most recent email.
          </p>
        </div>
        <Link
          to="/forgot-password"
          className="btn btn-primary mt-7 h-12 w-full text-[15px]"
        >
          Request a new link
        </Link>
        <Link
          to="/login"
          className="mt-4 block text-center text-sm text-white/50 hover:text-white"
        >
          Back to sign in
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <form
        ref={cardRef}
        onSubmit={submit}
        noValidate
        aria-busy={status === "loading"}
      >
        <h1 className="text-2xl font-semibold tracking-tight">
          Choose a new password
        </h1>
        <p className="mt-1.5 text-sm text-white/50">
          You'll be signed out on every device and can sign in with the new
          password.
        </p>

        <div className="mt-7 flex flex-col gap-4">
          <Field
            id="new-password"
            label="New password"
            icon={LockIcon}
            fieldRef={passwordRef}
            type={show ? "text" : "password"}
            autoComplete="new-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={attempted ? errors.password : undefined}
            disabled={busy}
            trailing={
              <button
                type="button"
                className="field-trailing"
                onClick={() => setShow((s) => !s)}
                aria-label="Show password"
                aria-pressed={show}
              >
                <EyeIcon size={18} />
              </button>
            }
          />
          <Field
            id="confirm-password"
            label="Confirm new password"
            icon={LockIcon}
            fieldRef={confirmRef}
            type={show ? "text" : "password"}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            error={attempted ? errors.confirm : undefined}
            disabled={busy}
          />
        </div>

        <p
          className={`mt-2.5 flex items-center gap-1.5 text-xs transition-colors duration-300 ${
            longEnough ? "text-emerald-300" : "text-white/40"
          }`}
        >
          <span
            className={`grid h-4 w-4 place-items-center rounded-full border transition-all duration-300 ${
              longEnough
                ? "border-emerald-400/60 bg-emerald-400/15"
                : "border-white/20"
            }`}
          >
            {longEnough && (
              <CheckIcon size={10} strokeWidth={3} className="check-draw" />
            )}
          </span>
          At least {MIN_PASSWORD} characters
        </p>

        <div className="fold" data-open={Boolean(error)}>
          <div>
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-3 text-sm text-red-200"
            >
              <AlertIcon size={17} className="mt-px shrink-0 text-red-300" />
              <span>{error}</span>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          data-state={status}
          className="btn btn-primary mt-7 h-12 w-full text-[15px]"
        >
          <span
            key={status}
            className="animate-fade-in flex items-center gap-2"
          >
            {status === "loading" && (
              <>
                <span className="spinner" aria-hidden="true" />
                Saving...
              </>
            )}
            {status === "success" && (
              <>
                <CheckIcon size={18} strokeWidth={2.4} className="check-draw" />
                Password updated
              </>
            )}
            {status === "idle" && (
              <>
                Reset password
                <ArrowRightIcon size={17} className="btn-arrow" />
              </>
            )}
          </span>
        </button>
      </form>
    </AuthLayout>
  );
};

export default ResetPassword;
