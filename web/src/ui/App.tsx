import { useEffect, useState } from 'react';
import { onSignedOut } from '../api/http.ts';
import { fetchPlayer, type Player } from '../api/sessionApi.ts';
import { Game } from './Game.tsx';
import { PlayerBar } from './session/PlayerBar.tsx';
import { SignInScreen } from './session/SignInScreen.tsx';
import { ServerDown } from './shared/ServerDown.tsx';

/** Asks who the player is, and only then shows the game. */
export function App() {
  /** `undefined` until the server answers, and `null` when nobody is signed in. */
  const [player, setPlayer] = useState<Player | null>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchPlayer(controller.signal).then(
      (found) => {
        if (!controller.signal.aborted) setPlayer(found);
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        console.error(error);
        setFailed(true);
      },
    );
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => onSignedOut(() => setPlayer(null)), []);

  if (player) {
    return (
      <>
        <Game player={player} />
        <PlayerBar player={player} onSignOut={() => setPlayer(null)} />
      </>
    );
  }

  if (player === null) return <SignInScreen onSignIn={setPlayer} />;

  if (failed) {
    const retry = () => {
      setFailed(false);
      setAttempt(attempt + 1);
    };
    return <ServerDown onRetry={retry} />;
  }

  return (
    <main className="message">
      <p className="panel">Loading…</p>
    </main>
  );
}
