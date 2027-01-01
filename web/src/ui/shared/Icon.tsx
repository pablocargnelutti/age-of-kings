import type { ReactNode } from 'react';

/**
 * The icons of the interface, each one with its own colors. `--wheat` and `--steel` change with what is behind:
 * darker over parchment, lighter over wood.
 */
const ICONS = {
  people: (
    <>
      <circle cx="9" cy="7.5" r="4.2" fill="#dda577" />
      <path fill="#3f7fae" d="M1 21c0-5 3-8 8-8s8 3 8 8z" />
      <circle cx="17" cy="8.5" r="3.3" fill="#b97f52" />
      <path fill="#b8483b" d="M15.5 13c5-.5 7.5 2.5 7.5 7h-5c0-3-.7-5.3-2.5-7z" />
    </>
  ),
  build: (
    <>
      <path fill="#8a5230" d="m13 9 8 9.5-2.5 2.5L9.5 12.5z" />
      <path fill="var(--steel)" d="M3 9 10 2l6 3.5-2 1.5.5 2-4 4-2-.5L7 15z" />
      <path fill="#7f8fa4" d="m3 9 4-4 5 7-1.5 1-2-.5L7 15z" />
    </>
  ),
  research: (
    <>
      <path fill="#b8483b" d="M1.5 4.5h21V21h-21z" />
      <path fill="#f4e6c5" d="M11.3 5.8C8.8 4 5.7 3.3 3 3.8V18c3-.4 6 .2 8.3 1.9z" />
      <path fill="#dfcb9f" d="M12.7 5.8C15.2 4 18.3 3.3 21 3.8V18c-3-.4-6 .2-8.3 1.9z" />
      <path
        stroke="#8a7350"
        d="M5 8c1.5 0 3 .3 4.3 1M5 11c1.5 0 3 .3 4.3 1M19 8c-1.5 0-3 .3-4.3 1M19 11c-1.5 0-3 .3-4.3 1"
      />
    </>
  ),
  bag: (
    <>
      <path fill="#a5673a" d="M4 11c0-3 2-5 5-5h6c3 0 5 2 5 5v10H4z" />
      <path fill="#8a5230" d="M4 14h16v3H4z" />
      <path fill="none" stroke="#6b3f22" strokeWidth="2" d="M8.5 6c0-4 7-4 7 0" />
      <path fill="#e9b53a" d="M10 13h4v5h-4z" />
    </>
  ),
  teach: (
    <>
      <path fill="#37506e" d="M12 4 1 9.5 12 15l11-5.5z" />
      <path fill="#4f7099" d="M5.5 13v4.5c3.5 3.5 9.5 3.5 13 0V13L12 16.5z" />
      <path stroke="#e9b53a" strokeWidth="1.5" d="M21 10.5V17" />
    </>
  ),
  hammer: (
    <>
      <path fill="#8a5230" d="M8.5 9h4v13h-4z" />
      <path fill="var(--steel)" d="M4 3.5h11l4 3.5-4 2.5H4z" />
    </>
  ),
  demolish: (
    <>
      <path fill="#a7adb6" d="M3 21v-9l4-2 2 3 3-5 3 4 2-2 4 3v8z" />
      <path fill="#7f8794" d="M3 21v-4h18v4zM11 13h3v3h-3z" />
      <path fill="none" stroke="#a32217" strokeWidth="2.5" strokeLinecap="round" d="m5 3 14 0M12 3v3" />
    </>
  ),
  shield: (
    <>
      <path fill="#b8312a" d="M12 2 21 5c0 8-3 14-9 17-6-3-9-9-9-17z" />
      <path fill="#e9dcc0" d="M12 2v20C6 19 3 13 3 5z" />
      <circle cx="12" cy="11" r="3" fill="#a9b8ca" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9.5" fill="#f0dfb6" stroke="#8a5230" strokeWidth="2" />
      <path fill="none" stroke="#3b2a20" strokeWidth="2" strokeLinecap="round" d="M12 6.5V12l3.5 2" />
    </>
  ),
  up: <path fill="#58a84a" d="m12 2 9 9.5h-5V22H8V11.5H3z" />,
  lock: (
    <>
      <path fill="none" stroke="#8a7350" strokeWidth="2.5" d="M7.5 11V7.5c0-6 9-6 9 0V11" />
      <path fill="#8a7350" d="M5 10.5h14V21H5z" />
    </>
  ),
  check: (
    <>
      <circle cx="12" cy="12" r="10" fill="#4c7a2c" />
      <path fill="none" stroke="#fff" strokeWidth="3" d="m7 12.5 3.5 3.5L17 8.5" />
    </>
  ),
  land: (
    <>
      <path fill="#8fb14f" d="M1 14 12 8l11 6-11 6z" />
      <path fill="#8a5230" d="m1 14 11 6v3L1 17z" />
      <path fill="#6b3f22" d="m23 14-11 6v3l11-6z" />
    </>
  ),
  close: <path fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" d="m6 6 12 12M18 6 6 18" />,
  turnLeft: (
    <>
      <path fill="none" stroke="currentColor" strokeWidth="2.8" d="M6 7.5a8 8 0 1 1-2 6.5" />
      <path fill="currentColor" d="M9 1.5v9H1.5z" />
    </>
  ),
  turnRight: (
    <>
      <path fill="none" stroke="currentColor" strokeWidth="2.8" d="M18 7.5a8 8 0 1 0 2 6.5" />
      <path fill="currentColor" d="M15 1.5v9h7.5z" />
    </>
  ),
  home: <path fill="currentColor" d="M12 3 2 11.5h2.6V21h5.6v-6h3.6v6h5.6v-9.5H22L18 8.1V4h-2.8v1.7z" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}
