/*
 * Floating-label input used on every auth screen (sign in, create account,
 * forgot password, reset password).
 */
const AuthField = ({
  id,
  label,
  icon,
  error,
  fieldRef,
  trailing,
  ...input
}) => {
  const Icon = icon;
  return (
    <div
      ref={fieldRef}
      className={`field ${trailing ? "has-trailing" : ""}`}
      data-invalid={error ? "true" : undefined}
    >
      <span className="field-icon">
        <Icon size={18} />
      </span>
      <input
        id={id}
        className="field-input"
        placeholder=" "
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        {...input}
      />
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      {trailing}
      <div className="fold" data-open={Boolean(error)}>
        <div>
          <p id={`${id}-error`} className="field-error" role="alert">
            {error}
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuthField;
