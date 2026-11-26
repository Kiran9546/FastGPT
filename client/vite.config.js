import process from "node:process";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/*
 * Content Security Policy for the production build.
 *
 * Added only at build time: the dev server injects inline scripts for hot
 * reload, which this policy (correctly) blocks.
 *
 * - Scripts only from this origin: an injected <script> cannot run.
 * - Network requests only to this origin and the FastGPT API.
 * - Images from https (generated images are served by ImageKit).
 * - Inline styles are allowed because React sets style attributes.
 *
 * frame-ancestors cannot be set from a <meta> tag; set it (and HSTS) as
 * response headers on whatever hosts the built files - see README.
 */
const cspPlugin = (apiUrl) => ({
  name: "fastgpt-csp",
  apply: "build",
  transformIndexHtml() {
    let apiOrigin = "";
    try {
      apiOrigin = apiUrl ? new URL(apiUrl).origin : "";
    } catch {
      apiOrigin = "";
    }
    const policy = [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      `connect-src 'self' ${apiOrigin}`.trim(),
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; ");
    return [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: policy },
        injectTo: "head-prepend",
      },
      {
        tag: "meta",
        attrs: { name: "referrer", content: "strict-origin-when-cross-origin" },
        injectTo: "head-prepend",
      },
    ];
  },
});

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  return {
    plugins: [react(), tailwindcss(), cspPlugin(env.VITE_SERVER_URL)],
  };
});
