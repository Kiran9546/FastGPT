import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { useAppContext } from "../context/AppContext";
import { assets } from "../assets/assets";
import Words from "../components/fx/Words";
import Field from "../components/auth/AuthField";
import AuthBackground from "../components/auth/AuthBackground";
import { useAuthOptions } from "../lib/authOptions";
import {
  AlertIcon,
  ArrowRightIcon,
  CheckIcon,
  ChatIcon,
  EyeIcon,
  HistoryIcon,
  ImageIcon,
  LockIcon,
  MailIcon,
  UserIcon,
} from "../components/fx/Icons";
import { shake, usePointerParallax } from "../fx/motion";

/*
 * Sign in and account creation.
 *
 * Authentication is unchanged: the form posts to /api/user/login or
 * /api/user/register and, on success, stores the JWT through saveToken and
 * sets the user. App then swaps straight to the workspace, which plays its
 * own entrance - nothing here waits on an animation before committing.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;
// bcrypt on the server only uses the first 72 bytes, so longer is refused.
const MAX_PASSWORD_BYTES = 72;

const validate = (values, isRegister) => {
  const errors = {};
  if (isRegister && !values.name.trim()) {
    errors.name = "Enter your name";
  }
  if (!values.email.trim()) {
    errors.email = "Enter your email address";
  } else if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = "That email address doesn't look right";
  }
  if (!values.password) {
    errors.password = "Enter your password";
  } else if (isRegister && values.password.length < MIN_PASSWORD) {
    errors.password = `Use at least ${MIN_PASSWORD} characters`;
  } else if (
    isRegister &&
    new TextEncoder().encode(values.password).length > MAX_PASSWORD_BYTES
  ) {
    errors.password = "That password is too long";
  }
  return errors;
};

const FIELD_ORDER = ["name", "email", "password"];

const HIGHLIGHTS = [
  { icon: ChatIcon, text: "Streaming replies that keep the thread in context" },
  { icon: ImageIcon, text: "Image generation in the same conversation" },
  { icon: HistoryIcon, text: "Every chat and image saved to your account" },
];

const Login = ({ mode = "login" }) => {
  const isRegister = mode === "register";
  const { axios, setUser, saveToken, navigate } = useAppContext();
  const sceneRef = usePointerParallax();
  const { passwordReset } = useAuthOptions();

  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const [touched, setTouched] = useState({});
  const [attempted, setAttempted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState("idle"); // idle | loading | success
  const [serverError, setServerError] = useState("");

  const cardRef = useRef(null);
  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const fieldRefs = { name: nameRef, email: emailRef, password: passwordRef };

  const errors = validate(values, isRegister);
  const errorFor = (field) =>
    attempted || touched[field] ? errors[field] : undefined;

  const busy = status === "loading" || status === "success";

  const update = (field) => (event) => {
    const value = event.target.value;
    setValues((prev) => ({ ...prev, [field]: value }));
    if (serverError) setServerError("");
  };

  const markTouched = (field) => () => {
    // Only judge a field once the user has typed in it and moved on.
    if (values[field]) setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const switchMode = (next) => {
    if (busy || next === mode) return;
    setAttempted(false);
    setTouched({});
    setServerError("");
    navigate(next === "register" ? "/register" : "/login", { replace: true });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;

    setAttempted(true);
    setServerError("");

    const firstInvalid = FIELD_ORDER.find((field) => errors[field]);
    if (firstInvalid) {
      const el = fieldRefs[firstInvalid].current;
      shake(el);
      el?.querySelector("input")?.focus();
      return;
    }

    const url = isRegister ? "/api/user/register" : "/api/user/login";
    const payload = isRegister
      ? {
          name: values.name.trim(),
          email: values.email.trim(),
          password: values.password,
        }
      : { email: values.email.trim(), password: values.password };

    setStatus("loading");

    try {
      const { data } = await axios.post(url, payload);

      if (data.success) {
        setStatus("success");
        // The token has to be stored before the user, so the context effect
        // that loads chats runs with a valid Authorization header.
        saveToken(data.token);
        if (data.user) setUser(data.user);
        toast.success(
          isRegister ? "Account created. Welcome to FastGPT" : "Welcome back!",
        );
        return;
      }

      setStatus("idle");
      setServerError(data.message || "Something went wrong. Please try again.");
      shake(cardRef.current);
    } catch (error) {
      setStatus("idle");
      const offline = error.request && !error.response;
      setServerError(
        offline
          ? "Can't reach the server. Check your connection and try again."
          : error.response?.data?.message || error.message,
      );
      shake(cardRef.current);
    }
  };

  const passwordLongEnough = values.password.length >= MIN_PASSWORD;

  return (
    <div
      ref={sceneRef}
      className="theme-dark bg-ink-950 relative flex min-h-[100svh] w-full overflow-hidden text-white"
    >
      <AuthBackground />

      {/* ------------------------------------------------- Content */}
      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-5 py-10 sm:px-8 lg:grid-cols-[1fr_minmax(0,440px)] lg:gap-20">
        <div className="hidden lg:block">
          <Link to="/" aria-label="FastGPT home" className="inline-block">
            <img src={assets.logo_full} alt="FastGPT" className="h-9 w-auto" />
          </Link>
          <h1
            key={mode}
            className="mt-10 text-5xl leading-[1.08] font-semibold tracking-tight"
          >
            <Words text={isRegister ? "Your AI workspace" : "Pick up where"} />
            <br />
            <Words
              text={isRegister ? "starts here." : "you left off."}
              delay={220}
              whole
              innerClassName="bg-gradient-to-r from-white via-[#d9c6ff] to-[#9fc0ff] bg-clip-text pb-1 text-transparent"
            />
          </h1>
          <ul className="mt-10 space-y-4">
            {HIGHLIGHTS.map(({ icon, text }, i) => {
              const Icon = icon;
              return (
                <li
                  key={text}
                  className="animate-fade-up flex items-center gap-3 text-white/65"
                  style={{ animationDelay: `${450 + i * 110}ms` }}
                >
                  <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-[#c9b0ff] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                    <Icon size={17} />
                  </span>
                  {text}
                </li>
              );
            })}
          </ul>
        </div>

        {/* Card */}
        <div className="mx-auto w-full max-w-[440px] [perspective:1400px]">
          <Link
            to="/"
            aria-label="FastGPT home"
            className="mb-8 flex justify-center lg:hidden"
          >
            <img src={assets.logo_full} alt="FastGPT" className="h-8 w-auto" />
          </Link>

          {/*
           * The form itself never moves with the pointer: a card that turns
           * while you aim at a button can make the click land elsewhere.
           * Depth comes from the plates behind it, which drift against the
           * pointer, and from the edge light along the top.
           */}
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

            <form
              ref={cardRef}
              onSubmit={handleSubmit}
              noValidate
              aria-busy={status === "loading"}
              className="bg-ink-850/95 relative rounded-[1.75rem] border border-white/10 p-6 shadow-[0_50px_100px_-40px_rgba(0,0,0,0.95),0_0_0_1px_rgba(255,255,255,0.02),inset_0_1px_0_rgba(255,255,255,0.08)] sm:p-8"
            >
              {/* Top edge light that follows the pointer. */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-8 top-0 h-px"
                style={{
                  background:
                    "linear-gradient(90deg, transparent, rgba(196,161,255,0.8) calc(50% + var(--px, 0) * 30%), transparent)",
                }}
              />

              <div
                className="seg mb-7"
                role="tablist"
                aria-label="Account"
                style={{ "--seg-index": isRegister ? 1 : 0 }}
              >
                <span className="seg-thumb" />
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isRegister}
                  onClick={() => switchMode("login")}
                  className="!py-2 !text-sm"
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isRegister}
                  onClick={() => switchMode("register")}
                  className="!py-2 !text-sm"
                >
                  Create account
                </button>
              </div>

              <h2 className="text-2xl font-semibold tracking-tight">
                {isRegister ? "Create your account" : "Welcome back"}
              </h2>
              <p className="mt-1.5 text-sm text-white/50">
                {isRegister
                  ? "New accounts start with 20 free credits."
                  : "Sign in to continue your conversations."}
              </p>

              <div className="mt-7 flex flex-col">
                <div
                  className="fold"
                  data-open={isRegister}
                  inert={!isRegister}
                >
                  <div>
                    <div className="pb-4">
                      <Field
                        id="name"
                        label="Name"
                        icon={UserIcon}
                        fieldRef={nameRef}
                        type="text"
                        autoComplete="name"
                        value={values.name}
                        onChange={update("name")}
                        onBlur={markTouched("name")}
                        error={isRegister ? errorFor("name") : undefined}
                        disabled={busy}
                      />
                    </div>
                  </div>
                </div>

                <Field
                  id="email"
                  label="Email"
                  icon={MailIcon}
                  fieldRef={emailRef}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={values.email}
                  onChange={update("email")}
                  onBlur={markTouched("email")}
                  error={errorFor("email")}
                  disabled={busy}
                />

                <div className="mt-4">
                  <Field
                    id="password"
                    label="Password"
                    icon={LockIcon}
                    fieldRef={passwordRef}
                    type={showPassword ? "text" : "password"}
                    autoComplete={
                      isRegister ? "new-password" : "current-password"
                    }
                    value={values.password}
                    onChange={update("password")}
                    onBlur={markTouched("password")}
                    error={errorFor("password")}
                    disabled={busy}
                    trailing={
                      <button
                        type="button"
                        className="field-trailing"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label="Show password"
                        aria-pressed={showPassword}
                      >
                        <EyeIcon size={18} />
                      </button>
                    }
                  />
                </div>

                {!isRegister && passwordReset && (
                  <div className="mt-2.5 flex justify-end">
                    <Link
                      to="/forgot-password"
                      state={{ email: values.email.trim() }}
                      className="text-xs font-medium text-[#c9b0ff] underline-offset-4 hover:underline"
                    >
                      Forgot password?
                    </Link>
                  </div>
                )}

                {isRegister && (
                  <p
                    className={`mt-2.5 flex items-center gap-1.5 text-xs transition-colors duration-300 ${
                      passwordLongEnough ? "text-emerald-300" : "text-white/40"
                    }`}
                  >
                    <span
                      className={`grid h-4 w-4 place-items-center rounded-full border transition-all duration-300 ${
                        passwordLongEnough
                          ? "border-emerald-400/60 bg-emerald-400/15"
                          : "border-white/20"
                      }`}
                    >
                      {passwordLongEnough && (
                        <CheckIcon
                          size={10}
                          strokeWidth={3}
                          className="check-draw"
                        />
                      )}
                    </span>
                    At least {MIN_PASSWORD} characters
                  </p>
                )}
              </div>

              <div className="fold" data-open={Boolean(serverError)}>
                <div>
                  <div
                    role="alert"
                    className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-3 text-sm text-red-200"
                  >
                    <AlertIcon
                      size={17}
                      className="mt-px shrink-0 text-red-300"
                    />
                    <span>{serverError}</span>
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
                      {isRegister
                        ? "Creating your account..."
                        : "Signing in..."}
                    </>
                  )}
                  {status === "success" && (
                    <>
                      <CheckIcon
                        size={18}
                        strokeWidth={2.4}
                        className="check-draw"
                      />
                      {isRegister ? "Account created" : "Signed in"}
                    </>
                  )}
                  {status === "idle" && (
                    <>
                      {isRegister ? "Create account" : "Sign in"}
                      <ArrowRightIcon size={17} className="btn-arrow" />
                    </>
                  )}
                </span>
              </button>

              <p className="mt-6 text-center text-sm text-white/50">
                {isRegister ? "Already have an account? " : "New to FastGPT? "}
                <button
                  type="button"
                  onClick={() => switchMode(isRegister ? "login" : "register")}
                  className="cursor-pointer font-medium text-[#c9b0ff] underline-offset-4 hover:underline"
                >
                  {isRegister ? "Sign in" : "Create an account"}
                </button>
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
