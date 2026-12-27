import type { ReactNode } from 'react';

/** The icons that a research can use, by the name that `rules/research.json` gives them. */
const ICONS: Record<string, ReactNode> = {
  hammer: <path d="M4 4h11l4 3.5-4 1.500h-2.500V21h-4V9H4z" />,
  wheat: (
    <path d="M11.2 22V9.5h1.6V22zM12 1.5c1.7 1.6 1.7 4.2 0 6-1.7-1.8-1.7-4.4 0-6zM5.5 6.5c3 0 5 1.5 5.3 4.5-3 0-5-1.5-5.3-4.5zm13 0c-3 0-5 1.5-5.3 4.5 3 0 5-1.5 5.3-4.5zm-13 5.5c3 0 5 1.5 5.3 4.5-3 0-5-1.5-5.3-4.5zm13 0c-3 0-5 1.5-5.3 4.5 3 0 5-1.5 5.3-4.5z" />
  ),
  axe: <path d="M10 2.500h3V5c3.5 0 6-1 7.5-2.500v11C19 12 16.5 11 13 11v10.500h-3z" />,
  saw: <path d="M2 8h14v7l-2-2-2 2-2-2-2 2-2-2-2 2-2-2zm15-1h5v9h-5zm1.7 2.500v4h1.600v-4z" />,
  chest: <path d="M3 11V8.500C3 6 5 4.5 7 4.500h10c2 0 4 1.5 4 4V11h-7V9.500h-4V11zm0 1.500h7V15h4v-2.500h7v7H3z" />,
  tower: <path d="M5 2.500h3V5h2.500V2.500h3V5H16V2.500h3V9l-2 1.500v11h-3.500V17h-3v4.500H7v-11L5 9z" />,
  book: <path d="M5.5 2.500H19V17H6.500c-1.3 0-1.3 2.5 0 2.500H19v2H6c-2 0-3-1.3-3-3V5c0-1.5 1-2.5 2.5-2.500zM8 6v1.800h8V6z" />,
};

/** A scroll, for the research without an icon. */
const SCROLL = <path d="M6 2.500h13v3h-2.500v13c0 2-1 3-2.5 3H4v-3h2zM8.5 7v1.600H14V7zm0 4v1.600H14V11z" />;

export function ResearchIcon({ icon }: { icon: string | undefined }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {(icon !== undefined && ICONS[icon]) || SCROLL}
    </svg>
  );
}
