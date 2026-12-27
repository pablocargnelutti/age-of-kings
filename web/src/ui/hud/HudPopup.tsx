import { type MouseEvent, type ReactNode, useEffect, useRef } from 'react';

/** The window of any option of the HUD. It also closes with Escape, or with a click outside it. */
export function HudPopup({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  const handleClick = (event: MouseEvent) => {
    // The content fills the dialog, so a click on the dialog itself is a click outside.
    if (event.target === dialog.current) onClose();
  };

  return (
    <dialog ref={dialog} className="hud-popup" aria-label={title} onCancel={onClose} onClick={handleClick}>
      <div className="hud-popup-content">
        <header>
          <h2>{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
