import { useTilt } from "../../fx/motion";

/*
 * A surface that tilts toward the pointer and catches a soft light where the
 * pointer is. Static on touch devices and with reduced motion.
 */
const Tilt = ({
  as = "div",
  max = 6,
  light = true,
  className = "",
  children,
  ...rest
}) => {
  const Tag = as;
  const ref = useTilt({ max });
  return (
    <Tag
      ref={ref}
      className={`tilt ${light ? "tilt-light" : ""} ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
};

export default Tilt;
