import { type MouseEvent, type ReactNode, useLayoutEffect, useRef } from 'react';
import { Icon } from './Icon.tsx';

export interface GameWindowProps {
  title: string;
  /** Under the title. */
  subtitle?: ReactNode;
  /** What the window is about, drawn beside the title. */
  picture?: ReactNode;
  /** For trees and other wide things. */
  isWide?: boolean;
  /** Buttons that stay in sight at the bottom. */
  footer?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

/** The parchment window where everything of the game opens. It also closes with Escape, or with a click outside it. */
export function GameWindow({ title, subtitle, picture, isWide, footer, onClose, children }: GameWindowProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  const handleClick = (event: MouseEvent) => {
    // The frame fills the dialog, so a click on the dialog itself is a click outside.
    if (event.target === dialog.current) onClose();
  };

  return (
    <dialog
      ref={dialog}
      className={`window${isWide ? ' is-wide' : ''}`}
      aria-label={title}
      onCancel={onClose}
      onClick={handleClick}
    >
      <div className="window-frame">
        <header className="window-header">
          {picture && <div className="window-picture">{picture}</div>}
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
        </header>
        {/* It takes the focus first, so that the window opens from its top. */}
        <div className="window-body" tabIndex={-1} autoFocus>
          {children}
        </div>
        {footer && <footer className="window-footer">{footer}</footer>}
        <button type="button" className="window-close" aria-label="Close" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
    </dialog>
  );
}
