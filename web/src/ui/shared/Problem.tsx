/** Why the server rejected what the player asked for. Nothing if it did not. */
export function Problem({ text }: { text: string | undefined }) {
  if (text === undefined) return null;
  return (
    <p role="alert" className="problem">
      {text}
    </p>
  );
}
