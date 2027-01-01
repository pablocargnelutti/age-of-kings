export function ServerDown({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="message">
      <div className="panel">
        <p>The server is not answering.</p>
        <button type="button" className="button is-main" onClick={onRetry}>
          Try again
        </button>
      </div>
    </main>
  );
}
