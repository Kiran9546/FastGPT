import { splitWords } from "../../fx/motion";

/*
 * Heading text whose words rise in one after another. Screen readers get the
 * plain sentence once instead of word-by-word fragments.
 *
 * Gradient text (background-clip: text) does not paint through transformed
 * children, so a gradient line passes `whole` and puts the gradient classes
 * in `innerClassName`: the line then rises as one piece that owns its fill.
 */
const Words = ({
  text,
  as = "span",
  delay = 0,
  whole = false,
  className = "",
  innerClassName = "",
}) => {
  const Tag = as;
  const parts = whole ? [{ word: text, index: 0 }] : splitWords(text);

  return (
    <Tag
      className={`words ${className}`}
      style={{ "--words-delay": `${delay}ms` }}
    >
      <span className="sr-only">{text}</span>
      {parts.map(({ word, index }) => (
        <span
          key={index}
          className={innerClassName}
          style={{ "--w": index }}
          aria-hidden="true"
        >
          {word}
          {index < parts.length - 1 ? " " : ""}
        </span>
      ))}
    </Tag>
  );
};

export default Words;
