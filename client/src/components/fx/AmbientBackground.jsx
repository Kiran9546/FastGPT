import { usePointerParallax } from "../../fx/motion";

/*
 * Workspace backdrop: two slow light sources and a receding floor grid. The
 * lights drift on their own and shift with the pointer by different depths,
 * which is what gives the flat UI something to sit "above".
 */
const AmbientBackground = ({ grid = true }) => {
  const ref = usePointerParallax();

  return (
    <div ref={ref} className="ambient" aria-hidden="true">
      <div className="depth" style={{ "--d": -22 }}>
        <div className="ambient-orb ambient-orb-a" />
      </div>
      <div className="depth" style={{ "--d": 30 }}>
        <div className="ambient-orb ambient-orb-b" />
      </div>
      {grid && (
        <div className="ambient-floor">
          <div className="ambient-plane">
            <div className="ambient-lines" />
          </div>
        </div>
      )}
    </div>
  );
};

export default AmbientBackground;
