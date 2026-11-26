/* Wireframe shapes for the landing and auth backgrounds. Purely decorative. */

export const GeoCube = ({ size = 72, className = "", style }) => (
  <div
    aria-hidden="true"
    className={`geo-cube ${className}`}
    style={{ "--size": `${size}px`, ...style }}
  >
    <span />
    <span />
    <span />
    <span />
    <span />
    <span />
  </div>
);

export const GeoRing = ({ size = 220, spin = "a", className = "", style }) => (
  <div
    aria-hidden="true"
    className={`geo-ring geo-spin-${spin} ${className}`}
    style={{ width: size, height: size, ...style }}
  />
);

export const GeoOrb = ({ size = 40, className = "", style }) => (
  <div
    aria-hidden="true"
    className={`geo-orb ${className}`}
    style={{ width: size, height: size, ...style }}
  />
);
