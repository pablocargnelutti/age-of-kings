import { useState } from 'react';

export interface ConfirmButtonProps {
  label: string;
  /** What is lost, said before asking again. */
  warning: string;
  /** The button that does it. */
  confirm: string;
  /** The button that goes back. */
  keep: string;
  disabled: boolean;
  onConfirm: () => void;
}

/** A button that asks again before doing something that cannot be undone. */
export function ConfirmButton({ label, warning, confirm, keep, disabled, onConfirm }: ConfirmButtonProps) {
  const [isAsking, setIsAsking] = useState(false);
  if (!isAsking) {
    return (
      <button type="button" className="button" disabled={disabled} onClick={() => setIsAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <div className="confirm">
      <p role="alert">{warning}</p>
      <div className="actions">
        <button
          type="button"
          className="button is-danger"
          disabled={disabled}
          onClick={() => {
            setIsAsking(false);
            onConfirm();
          }}
        >
          {confirm}
        </button>
        <button type="button" className="button" disabled={disabled} onClick={() => setIsAsking(false)}>
          {keep}
        </button>
      </div>
    </div>
  );
}
