import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/*
 * Small dropdown menu. Keyboard accessible (arrows, Home/End, Escape),
 * closes on an outside click or scroll, and renders in a portal so a
 * scrolling sidebar never clips it.
 *
 * items: [{ label, icon, onSelect, danger?, hidden? }]
 */
const MENU_WIDTH = 216;

const Menu = ({
  label,
  items,
  children,
  buttonClassName = "",
  tip,
  align = "end",
}) => {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const visible = items.filter((item) => !item.hidden);

  const place = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const height = visible.length * 38 + 10;
    const fitsBelow = rect.bottom + 6 + height <= window.innerHeight;
    const left = align === "end" ? rect.right - MENU_WIDTH : rect.left;
    setPosition({
      top: fitsBelow ? rect.bottom + 6 : Math.max(8, rect.top - height - 6),
      left: Math.min(Math.max(8, left), window.innerWidth - MENU_WIDTH - 8),
    });
  };

  useLayoutEffect(() => {
    if (open) menuRef.current?.querySelector('[role="menuitem"]')?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event) => {
      if (
        menuRef.current?.contains(event.target) ||
        buttonRef.current?.contains(event.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const dismiss = () => setOpen(false);
    /*
     * Close only when something that contains the trigger scrolls (so the
     * menu would detach from its button). The conversation auto-scrolling
     * elsewhere on the page must not snap an open menu shut.
     */
    const onScroll = (event) => {
      const target =
        event.target === document ? document.documentElement : event.target;
      if (target instanceof Node && target.contains(buttonRef.current))
        setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  const onMenuKeyDown = (event) => {
    const entries = [
      ...(menuRef.current?.querySelectorAll('[role="menuitem"]') || []),
    ];
    const index = entries.indexOf(document.activeElement);
    const focus = (i) =>
      entries[(i + entries.length) % entries.length]?.focus();

    if (event.key === "ArrowDown") focus(index + 1);
    else if (event.key === "ArrowUp") focus(index - 1);
    else if (event.key === "Home") focus(0);
    else if (event.key === "End") focus(entries.length - 1);
    else if (event.key === "Escape" || event.key === "Tab") {
      setOpen(false);
      if (event.key === "Escape") {
        event.stopPropagation();
        buttonRef.current?.focus();
      }
      return;
    } else return;
    event.preventDefault();
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        data-tip={open ? undefined : tip}
        onClick={(event) => {
          event.stopPropagation();
          if (!open) place();
          setOpen((value) => !value);
        }}
        className={buttonClassName}
      >
        {children}
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={label}
            onKeyDown={onMenuKeyDown}
            onClick={(event) => event.stopPropagation()}
            style={{
              top: position.top,
              left: position.left,
              width: MENU_WIDTH,
            }}
            className="animate-fade-in border-ws-line-strong bg-ws-raised text-ws-text fixed z-50 rounded-xl border p-1 shadow-[var(--hl),var(--e3)]"
          >
            {visible.map(
              ({ label: itemLabel, icon: Icon, onSelect, danger }) => (
                <button
                  key={itemLabel}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onSelect();
                  }}
                  className={`flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] transition-colors outline-none ${
                    danger
                      ? "text-red-600 hover:bg-red-500/10 focus-visible:bg-red-500/10 dark:text-red-400"
                      : "hover:bg-ws-accent-soft focus-visible:bg-ws-accent-soft"
                  }`}
                >
                  {Icon && <Icon size={15} className="shrink-0" />}
                  {itemLabel}
                </button>
              ),
            )}
          </div>,
          document.body,
        )}
    </>
  );
};

export default Menu;
