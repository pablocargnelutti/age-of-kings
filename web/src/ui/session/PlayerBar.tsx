import { useState } from 'react';
import { signOut, type Player } from '../../api/sessionApi.ts';
import { Icon } from '../shared/Icon.tsx';

export function PlayerBar({ player, onSignOut }: { player: Player; onSignOut: () => void }) {
  const [failed, setFailed] = useState(false);

  const handleClick = () => {
    signOut().then(onSignOut, (error: unknown) => {
      console.error(error);
      setFailed(true);
    });
  };

  return (
    <div className="player-bar">
      <Icon name="shield" />
      <div>
        <strong>{player.name}</strong>
        <button type="button" onClick={handleClick}>
          {failed ? 'Try again' : 'Sign out'}
        </button>
      </div>
    </div>
  );
}
