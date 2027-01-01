/** How much of something is done. `label` says what, for who cannot see it. */
export function ProgressBar({ label, value, max }: { label: string; value: number; max: number }) {
  return <progress className="bar" aria-label={label} max={max} value={Math.max(0, Math.min(max, value))} />;
}
