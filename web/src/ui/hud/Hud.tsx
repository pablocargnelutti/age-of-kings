import { useEffect, useState } from 'react';
import { Icon } from '../shared/Icon.tsx';
import { HUD_OPTIONS } from './hudOptions.tsx';
import type { HudGame } from './hudTypes.ts';

/** The bar with the options of the game. Each one opens its window, one at a time. */
export function Hud({ game }: { game: HudGame }) {
  const [openId, setOpenId] = useState<string>();
  const open = HUD_OPTIONS.find(({ id }) => id === openId);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (document.querySelector('dialog[open]')) return;
      const option = HUD_OPTIONS.find(({ key }) => key.code === event.code);
      if (option) setOpenId(option.id);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  return (
    <>
      <nav className="hud-bar" aria-label="Game options">
        {HUD_OPTIONS.map(({ id, label, icon, key }) => (
          <button key={id} type="button" title={`${label} (${key.name})`} onClick={() => setOpenId(id)}>
            <Icon name={icon} />
            {label}
          </button>
        ))}
      </nav>
      {open && <open.Window game={game} onClose={() => setOpenId(undefined)} />}
    </>
  );
}
