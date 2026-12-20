import { useEffect, useRef, type ReactNode } from "react";
import Icon from "./Icon";

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Window above the page, used for the staff forms (add / edit).
 * - Escape or the × button closes it; a click outside does NOT (it would lose what was typed);
 * - the first field gets the focus, and the focus goes back to the button that opened it;
 * - the page behind does not scroll while it is open.
 */
export default function Modal({ title, onClose, children }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  // Always call the latest onClose without re-running the effect below on every render
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const firstField = dialogRef.current?.querySelector<HTMLElement>("input, select, textarea");
    (firstField ?? closeButtonRef.current)?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      opener?.focus();
    };
  }, []);

  return (
    <div className="dialog-backdrop" role="presentation">
      <div ref={dialogRef} className="dialog dialog-wide" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="dialog-header">
          <h3 id="modal-title">{title}</h3>
          <button ref={closeButtonRef} type="button" className="icon-btn" aria-label="Fermer" onClick={onClose}>
            <Icon name="close" size={17} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
