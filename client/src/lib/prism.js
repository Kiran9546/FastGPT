/*
 * Prism with the languages people most often ask about. Order matters:
 * some grammars extend others (cpp extends c, tsx extends jsx + typescript).
 */
import Prism from "prismjs";
import "prismjs/components/prism-markup-templating";
import "prismjs/components/prism-c";
import "prismjs/components/prism-cpp";
import "prismjs/components/prism-csharp";
import "prismjs/components/prism-java";
import "prismjs/components/prism-python";
import "prismjs/components/prism-bash";
import "prismjs/components/prism-json";
import "prismjs/components/prism-typescript";
import "prismjs/components/prism-jsx";
import "prismjs/components/prism-tsx";
import "prismjs/components/prism-go";
import "prismjs/components/prism-rust";
import "prismjs/components/prism-sql";
import "prismjs/components/prism-yaml";
import "prismjs/components/prism-markdown";
import "prismjs/components/prism-php";
import "prismjs/components/prism-ruby";
import "prismjs/components/prism-kotlin";
import "prismjs/components/prism-swift";
import "prismjs/components/prism-diff";
import "prismjs/components/prism-docker";

const ALIASES = {
  js: "javascript",
  node: "javascript",
  ts: "typescript",
  py: "python",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  console: "bash",
  html: "markup",
  xml: "markup",
  svg: "markup",
  yml: "yaml",
  md: "markdown",
  "c++": "cpp",
  cs: "csharp",
  rb: "ruby",
  kt: "kotlin",
  dockerfile: "docker",
};

export const resolveLanguage = (lang) => {
  const key = (lang || "").toLowerCase();
  const name = ALIASES[key] || key;
  return Prism.languages[name] ? name : null;
};

/*
 * Prism.highlight escapes the source (& < >) before wrapping tokens in
 * spans, so its output is safe to render as HTML: code can never become
 * markup or script.
 */
export const highlight = (code, language) =>
  Prism.highlight(code, Prism.languages[language], language);
