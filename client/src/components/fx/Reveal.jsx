import { useReveal } from "../../fx/motion";

/* Rises into place, with a little perspective, the first time it scrolls in. */
const Reveal = ({
  as = "div",
  delay = 0,
  className = "",
  style,
  children,
  ...rest
}) => {
  const Tag = as;
  const ref = useReveal();
  return (
    <Tag
      ref={ref}
      className={`reveal ${className}`}
      style={{ "--delay": `${delay}ms`, ...style }}
      {...rest}
    >
      {children}
    </Tag>
  );
};

export default Reveal;
