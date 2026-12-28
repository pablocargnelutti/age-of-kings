export function ServerDown({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="message">
      <p>The server is not answering.</p>
      <button type="button" onClick={onRetry}>
        Try again
      </button>
    </main>
  );
}
