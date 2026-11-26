import NetworkCanvas from "../fx/NetworkCanvas";
import { GeoCube, GeoOrb, GeoRing } from "../fx/Geometry";

/*
 * The animated backdrop shared by every auth screen. Decorative only and
 * pointer-events: none, so it can never intercept a click or a keystroke.
 * Depth layers read --px/--py from the parallax hook on the page root.
 */
const AuthBackground = () => (
  <div className="pointer-events-none absolute inset-0" aria-hidden="true">
    <NetworkCanvas className="absolute inset-0 opacity-60" density={0.8} />
    <div className="absolute inset-0 bg-[radial-gradient(50%_60%_at_75%_50%,rgba(116,102,247,0.16),transparent_70%)]" />

    <div className="depth absolute inset-0" style={{ "--d": -26 }}>
      <GeoRing size={420} spin="a" className="-bottom-48 -left-40 opacity-70" />
    </div>
    <div className="depth absolute inset-0" style={{ "--d": 34 }}>
      <div className="absolute top-[12%] right-[8%] [perspective:700px] max-sm:hidden">
        <GeoCube size={84} />
      </div>
    </div>
    <div className="depth absolute inset-0" style={{ "--d": 18 }}>
      <GeoRing
        size={160}
        spin="b"
        className="top-[18%] left-[42%] opacity-50 max-lg:hidden"
      />
    </div>
    <div className="depth absolute inset-0" style={{ "--d": 50 }}>
      <GeoOrb size={26} className="animate-float top-[70%] right-[14%]" />
      <GeoOrb
        size={16}
        className="animate-float-slow top-[24%] left-[12%] max-sm:hidden"
      />
    </div>
  </div>
);

export default AuthBackground;
