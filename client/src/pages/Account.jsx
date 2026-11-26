import React, { useState } from "react";
import moment from "moment";
import toast from "react-hot-toast";
import { useAppContext } from "../context/AppContext";
import {
  EyeIcon,
  LockIcon,
  LogoutIcon,
  ShieldIcon,
  UserIcon,
} from "../components/fx/Icons";

const MIN_PASSWORD = 8;

const Section = ({ icon: Icon, title, description, children }) => {
  const SectionIcon = Icon;
  return (
    <section className="border-ws-line bg-ws-raised rounded-2xl border shadow-[var(--hl),var(--e1)]">
      <div className="border-ws-line flex items-start gap-3 border-b px-5 py-4">
        <span className="bg-ws-accent-soft text-ws-accent mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg">
          <SectionIcon size={16} />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold">{title}</h2>
          {description && (
            <p className="text-ws-muted mt-0.5 text-sm">{description}</p>
          )}
        </div>
      </div>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
};

const PasswordInput = ({
  id,
  label,
  value,
  onChange,
  autoComplete,
  error,
  show,
}) => (
  <div>
    <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
      {label}
    </label>
    <input
      id={id}
      type={show ? "text" : "password"}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      autoComplete={autoComplete}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : undefined}
      className={`bg-ws-bg focus:border-brand/60 focus:ring-brand/10 h-10 w-full rounded-lg border px-3 text-sm transition-colors outline-none focus:ring-4 ${
        error ? "border-red-400/70" : "border-ws-line-strong"
      }`}
    />
    {error && (
      <p
        id={`${id}-error`}
        role="alert"
        className="mt-1.5 text-xs text-red-500 dark:text-red-300"
      >
        {error}
      </p>
    )}
  </div>
);

const ChangePassword = () => {
  const { axios, saveToken } = useAppContext();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);

  const errors = {};
  if (!current) errors.current = "Enter your current password";
  if (next.length < MIN_PASSWORD)
    errors.next = `Use at least ${MIN_PASSWORD} characters`;
  else if (new TextEncoder().encode(next).length > 72)
    errors.next = "That password is too long";
  else if (next === current) errors.next = "Choose a different password";
  if (confirm !== next) errors.confirm = "Passwords don't match";

  const shown = (field) => (attempted ? errors[field] : undefined);

  const submit = async (e) => {
    e.preventDefault();
    setAttempted(true);
    if (Object.keys(errors).length || saving) return;

    setSaving(true);
    try {
      const { data } = await axios.post("/api/user/change-password", {
        currentPassword: current,
        newPassword: next,
      });
      // Other sessions are now invalid; this device keeps working with the new token.
      saveToken(data.token);
      toast.success(data.message || "Password updated");
      setCurrent("");
      setNext("");
      setConfirm("");
      setAttempted(false);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Couldn't update your password",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="grid max-w-md gap-4">
      <PasswordInput
        id="current-password"
        label="Current password"
        value={current}
        onChange={setCurrent}
        autoComplete="current-password"
        error={shown("current")}
        show={show}
      />
      <PasswordInput
        id="new-password"
        label="New password"
        value={next}
        onChange={setNext}
        autoComplete="new-password"
        error={shown("next")}
        show={show}
      />
      <PasswordInput
        id="confirm-password"
        label="Confirm new password"
        value={confirm}
        onChange={setConfirm}
        autoComplete="new-password"
        error={shown("confirm")}
        show={show}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-pressed={show}
          className="text-ws-muted hover:text-ws-text flex cursor-pointer items-center gap-1.5 text-xs"
        >
          <EyeIcon size={15} />
          {show ? "Hide passwords" : "Show passwords"}
        </button>
        <button
          type="submit"
          disabled={saving}
          className="flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[#7466f7] px-4 text-sm font-medium text-white transition-colors hover:bg-[#6657ee] disabled:opacity-60"
        >
          {saving && <span className="spinner" aria-hidden="true" />}
          Update password
        </button>
      </div>
      <p className="text-ws-muted text-xs">
        Updating your password signs you out on every other device.
      </p>
    </form>
  );
};

const Sessions = () => {
  const { axios, logout } = useAppContext();
  const [confirming, setConfirming] = useState(false);
  const [working, setWorking] = useState(false);

  const signOutEverywhere = async () => {
    setWorking(true);
    try {
      await axios.post("/api/user/logout-all");
      logout("Signed out of all devices");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Couldn't sign out other devices",
      );
      setWorking(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="text-ws-muted max-w-md text-sm">
        Ends every active session, including this one. Use it if you signed in
        on a shared computer or think someone else has access to your account.
      </p>
      {confirming ? (
        <div className="animate-fade-in flex items-center gap-2">
          <button
            type="button"
            onClick={() => setConfirming(false)}
            disabled={working}
            className="border-ws-line-strong hover:bg-ws-accent-soft h-9 cursor-pointer rounded-lg border px-3 text-sm"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={signOutEverywhere}
            disabled={working}
            className="flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-red-500 px-3 text-sm font-medium text-white hover:bg-red-600 disabled:opacity-70"
          >
            {working && <span className="spinner" aria-hidden="true" />}
            Sign out everywhere
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="border-ws-line-strong flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm transition-colors hover:border-red-400/60 hover:text-red-500"
        >
          <LogoutIcon size={15} />
          Sign out of all devices
        </button>
      )}
    </div>
  );
};

const Account = () => {
  const { user } = useAppContext();

  const rows = [
    ["Name", user?.name],
    ["Email", user?.email],
    ["Credits", user?.isMaster ? "Unlimited (master account)" : user?.credits],
    [
      "Member since",
      user?.createdAt ? moment(user.createdAt).format("D MMMM YYYY") : "-",
    ],
  ];

  return (
    <div className="h-full w-full overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl px-4 pt-16 pb-16 sm:px-6 md:pt-10">
        <div className="animate-fade-up mb-8">
          <h1 className="text-2xl font-semibold tracking-tight">Account</h1>
          <p className="text-ws-muted mt-1 text-sm">
            Your profile and sign-in security.
          </p>
        </div>

        <div className="grid gap-5">
          <Section icon={UserIcon} title="Profile">
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[140px_1fr]">
              {rows.map(([label, value]) => (
                <React.Fragment key={label}>
                  <dt className="text-ws-muted">{label}</dt>
                  <dd className="min-w-0 truncate font-medium">{value}</dd>
                </React.Fragment>
              ))}
            </dl>
          </Section>

          <Section
            icon={LockIcon}
            title="Change password"
            description="Use at least 8 characters. A passphrase of a few words works well."
          >
            <ChangePassword />
          </Section>

          <Section icon={ShieldIcon} title="Sessions">
            <Sessions />
          </Section>
        </div>
      </div>
    </div>
  );
};

export default Account;
