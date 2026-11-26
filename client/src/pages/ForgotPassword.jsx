import { useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAppContext } from "../context/AppContext";
import AuthLayout from "../components/auth/AuthLayout";
import Field from "../components/auth/AuthField";
import {
  AlertIcon,
  ArrowRightIcon,
  CheckIcon,
  MailIcon,
} from "../components/fx/Icons";
import { shake } from "../fx/motion";
import { useAuthOptions } from "../lib/authOptions";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/*
 * Request a reset link. The confirmation is the same whether or not the
 * email has an account, so this page can't be used to look up users.
 */
const ForgotPassword = () => {
  const { axios } = useAppContext();
  const { state } = useLocation();
  const { passwordReset, loaded } = useAuthOptions();

  const [email, setEmail] = useState(state?.email || "");
  const [attempted, setAttempted] = useState(false);
  const [status, setStatus] = useState("idle"); // idle | loading | sent
  const [error, setError] = useState("");
  const [sentMessage, setSentMessage] = useState("");

  const cardRef = useRef(null);
  const fieldRef = useRef(null);

  const trimmed = email.trim();
  const fieldError = !trimmed
    ? "Enter your email address"
    : !EMAIL_PATTERN.test(trimmed)
      ? "That email address doesn't look right"
      : "";

  const submit = async (e) => {
    e.preventDefault();
    if (status === "loading") return;
    setAttempted(true);
    setError("");

    if (fieldError) {
      shake(fieldRef.current);
      fieldRef.current?.querySelector("input")?.focus();
      return;
    }

    setStatus("loading");
    try {
      const { data } = await axios.post("/api/user/forgot-password", {
        email: trimmed,
      });
      setSentMessage(data.message);
      setStatus("sent");
    } catch (err) {
      setStatus("idle");
      const offline = err.request && !err.response;
      setError(
        offline
          ? "Can't reach the server. Check your connection and try again."
          : err.response?.data?.message ||
              "Something went wrong. Please try again.",
      );
      shake(cardRef.current);
    }
  };

  if (loaded && !passwordReset) {
    return (
      <AuthLayout>
        <h1 className="text-2xl font-semibold tracking-tight">
          Password reset unavailable
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-white/55">
          Password reset by email isn't set up on this FastGPT server yet.
          Please contact the site owner for help with your account.
        </p>
        <Link
          to="/login"
          className="btn btn-primary mt-7 h-12 w-full text-[15px]"
        >
          Back to sign in
        </Link>
      </AuthLayout>
    );
  }

  if (status === "sent") {
    return (
      <AuthLayout>
        <div className="flex flex-col items-center text-center" role="status">
          <span className="grid h-14 w-14 place-items-center rounded-2xl border border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
            <CheckIcon size={26} strokeWidth={2.2} className="check-draw" />
          </span>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight">
            Check your email
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-white/55">
            {sentMessage}
          </p>
          <p className="mt-3 text-xs leading-relaxed text-white/40">
            Nothing after a few minutes? Check your spam folder, or make sure
            you used the address you signed up with.
          </p>
        </div>
        <Link
          to="/login"
          className="btn btn-primary mt-7 h-12 w-full text-[15px]"
        >
          Back to sign in
        </Link>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="mt-4 w-full cursor-pointer text-center text-sm text-white/50 hover:text-white"
        >
          Use a different email
        </button>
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
          Forgot your password?
        </h1>
        <p className="mt-1.5 text-sm text-white/50">
          Enter the email you signed up with and we'll send you a link to choose
          a new one.
        </p>

        <div className="mt-7">
          <Field
            id="email"
            label="Email"
            icon={MailIcon}
            fieldRef={fieldRef}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError("");
            }}
            error={attempted ? fieldError : undefined}
            disabled={status === "loading"}
          />
        </div>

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
          disabled={status === "loading"}
          data-state={status}
          className="btn btn-primary mt-7 h-12 w-full text-[15px]"
        >
          <span
            key={status}
            className="animate-fade-in flex items-center gap-2"
          >
            {status === "loading" ? (
              <>
                <span className="spinner" aria-hidden="true" />
                Sending link...
              </>
            ) : (
              <>
                Send reset link
                <ArrowRightIcon size={17} className="btn-arrow" />
              </>
            )}
          </span>
        </button>

        <p className="mt-6 text-center text-sm text-white/50">
          Remembered it?{" "}
          <Link
            to="/login"
            className="font-medium text-[#c9b0ff] underline-offset-4 hover:underline"
          >
            Back to sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
};

export default ForgotPassword;
