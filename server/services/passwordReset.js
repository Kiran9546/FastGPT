import crypto from "crypto";
import { config } from "../configs/env.js";
import PasswordResetToken from "../models/PasswordResetToken.js";
import { escapeHtml, sendMail } from "./mail.js";

export const RESET_TOKEN_TTL_MINUTES = 30;

export const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

/*
 * The link uses the URL fragment (#token=...). Browsers never send the
 * fragment to a server, so the token stays out of web-server logs, proxies
 * and Referer headers. The reset page removes it from the address bar.
 */
const resetLink = (token) => `${config.clientUrl}/reset-password#token=${token}`;

const layout = (title, bodyHtml) => `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f5f4f9;font-family:Arial,Helvetica,sans-serif;color:#1b1726">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e6e3ee;border-radius:12px;padding:28px">
    <p style="margin:0 0 20px;font-size:18px;font-weight:bold">FastGPT</p>
    <h1 style="margin:0 0 12px;font-size:20px">${title}</h1>
    ${bodyHtml}
  </div>
</body></html>`;

/*
 * Creates a fresh token (replacing any earlier one for this user) and
 * emails the link. Returns nothing: callers must not reveal the outcome.
 */
export const issuePasswordReset = async (user) => {
  const token = crypto.randomBytes(32).toString("hex");

  // Only the newest link works.
  await PasswordResetToken.deleteMany({ userId: user._id });
  await PasswordResetToken.create({
    userId: user._id,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000),
  });

  const link = resetLink(token);

  if (config.resetLinksToConsole && !config.mail.enabled) {
    // Development only (refused in production by configs/env.js).
    console.log(`[dev] Password reset link: ${link}`);
    return;
  }

  const name = escapeHtml(user.name);
  await sendMail({
    to: user.email,
    subject: "Reset your FastGPT password",
    text:
      `Hi ${user.name},\n\n` +
      `Someone asked to reset the password for your FastGPT account. ` +
      `Open this link to choose a new one:\n\n${link}\n\n` +
      `The link works once and expires in ${RESET_TOKEN_TTL_MINUTES} minutes. ` +
      `If you didn't ask for this, you can ignore this email - your password won't change.`,
    html: layout(
      "Reset your password",
      `<p style="margin:0 0 16px;line-height:1.6">Hi ${name}, someone asked to reset the password for your FastGPT account.</p>
       <p style="margin:0 0 20px"><a href="${escapeHtml(link)}" style="display:inline-block;background:#7466f7;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:8px;font-weight:bold">Choose a new password</a></p>
       <p style="margin:0 0 8px;line-height:1.6;color:#6c667a;font-size:14px">The link works once and expires in ${RESET_TOKEN_TTL_MINUTES} minutes.</p>
       <p style="margin:0;line-height:1.6;color:#6c667a;font-size:14px">If you didn't ask for this, ignore this email - your password won't change.</p>`,
    ),
  });
};

/* Tells the account owner their password changed (if email is set up). */
export const notifyPasswordChanged = async (user) => {
  const name = escapeHtml(user.name);
  await sendMail({
    to: user.email,
    subject: "Your FastGPT password was changed",
    text:
      `Hi ${user.name},\n\n` +
      `The password for your FastGPT account was just changed, and other ` +
      `devices were signed out.\n\nIf this wasn't you, reset your password ` +
      `straight away from the sign-in page using "Forgot password".`,
    html: layout(
      "Your password was changed",
      `<p style="margin:0 0 16px;line-height:1.6">Hi ${name}, the password for your FastGPT account was just changed and other devices were signed out.</p>
       <p style="margin:0;line-height:1.6;color:#6c667a;font-size:14px">If this wasn't you, reset your password straight away from the sign-in page using "Forgot password".</p>`,
    ),
  });
};
