import type { ReactNode } from 'react';

const WHEAT = (
  <path
    fill="var(--wheat)"
    d="M11.2 22V9.5h1.6V22zM12 1.5c1.7 1.6 1.7 4.2 0 6-1.7-1.8-1.7-4.4 0-6zM5.5 6.5c3 0 5 1.5 5.3 4.5-3 0-5-1.5-5.3-4.5zm13 0c-3 0-5 1.5-5.3 4.5 3 0 5-1.5 5.3-4.5zm-13 5.5c3 0 5 1.5 5.3 4.5-3 0-5-1.5-5.3-4.5zm13 0c-3 0-5 1.5-5.3 4.5 3 0 5-1.5 5.3-4.5z"
  />
);

/** The icons that a research can use, by the name that `rules/research.json` gives them. */
const ICONS: Record<string, ReactNode> = {
  hammer: (
    <>
      <path fill="#8a5230" d="M8.5 9h4v13h-4z" />
      <path fill="var(--steel)" d="M4 3.5h11l4 3.5-4 2.5H4z" />
    </>
  ),
  wheat: WHEAT,
  axe: (
    <>
      <path fill="#8a5230" d="M10 2.5h3V22h-3z" />
      <path fill="var(--steel)" d="M13 4.5c3.5 0 6-1 7.5-2.5v11C19 11.5 16.5 10.5 13 10.5z" />
    </>
  ),
  saw: (
    <>
      <path fill="var(--steel)" d="M2 8h14v7l-2-2-2 2-2-2-2 2-2-2-2 2-2-2z" />
      <path fill="#8a5230" d="M16 7h6v10h-6zm2 3v4h2v-4z" />
    </>
  ),
  chest: (
    <>
      <path fill="#a5673a" d="M3 11V8.5C3 6 5 4.5 7 4.5h10c2 0 4 1.5 4 4V20H3z" />
      <path fill="#e9b53a" d="M3 10.5h18v2H3zm7-1h4v5h-4z" />
    </>
  ),
  tower: (
    <>
      <path fill="#8f97a3" d="M5 2.5h3V5h2.5V2.5h3V5H16V2.5h3V9l-2 1.5v11H7v-11L5 9z" />
      <path fill="#6b3f22" d="M10 16h4v5.5h-4z" />
    </>
  ),
  book: (
    <>
      <path fill="#b8483b" d="M1.5 4.5h21V21h-21z" />
      <path fill="#f4e6c5" d="M11.3 5.8C8.8 4 5.7 3.3 3 3.8V18c3-.4 6 .2 8.3 1.9z" />
      <path fill="#dfcb9f" d="M12.7 5.8C15.2 4 18.3 3.3 21 3.8V18c-3-.4-6 .2-8.3 1.9z" />
    </>
  ),
};

/** A scroll, for the research without an icon. */
const SCROLL = (
  <>
    <path fill="#f0dfb6" stroke="#8a5230" d="M6 2.5h13v3h-2.5v13c0 2-1 3-2.5 3H4v-3h2z" />
    <path fill="#8a5230" d="M8.5 7v1.6H14V7zm0 4v1.6H14V11z" />
  </>
);

export function ResearchIcon({ icon }: { icon: string | undefined }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      {(icon !== undefined && ICONS[icon]) || SCROLL}
    </svg>
  );
}
