import nodemailer from "nodemailer";
import { config } from "../configs/env.js";

/*
 * Outgoing email over SMTP. Works with any provider that offers SMTP
 * (Gmail with an app password, Resend, SendGrid, Brevo, Mailgun, SES...).
 *
 * Nothing here logs addresses, links or message bodies.
 */

let transporter = null;

const getTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.secure,
      auth: config.mail.user ? { user: config.mail.user, pass: config.mail.pass } : undefined,
      // Refuse to send credentials or reset links over an unencrypted link.
      requireTLS: !config.mail.secure,
      connectionTimeout: 15000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
    });
  }
  return transporter;
};

export const mailEnabled = () => config.mail.enabled;

// Password reset is offered when it can actually reach the user.
export const passwordResetAvailable = () =>
  config.mail.enabled || config.resetLinksToConsole;

export const sendMail = async ({ to, subject, text, html }) => {
  if (!config.mail.enabled) return false;
  await getTransporter().sendMail({ from: config.mail.from, to, subject, text, html });
  return true;
};

/* Escapes a value for safe use inside the HTML emails. */
export const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
