import type { ReactNode } from 'react';
import type { ResourceType } from '../../api/economyApi.ts';

/** The icons that a resource can use, by the name that `rules/resources.json` gives them. */
const ICONS: Record<string, ReactNode> = {
  wheat: (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="var(--wheat)">
      <path d="M11.2 22V9.5h1.6V22zM12 1.5c1.7 1.6 1.7 4.2 0 6-1.7-1.8-1.7-4.4 0-6zM5.5 6.5c3 0 5 1.5 5.3 4.5-3 0-5-1.5-5.3-4.5zm13 0c-3 0-5 1.5-5.3 4.5 3 0 5-1.5 5.3-4.5zm-13 5.5c3 0 5 1.5 5.3 4.5-3 0-5-1.5-5.3-4.5zm13 0c-3 0-5 1.5-5.3 4.5 3 0 5-1.5 5.3-4.5z" />
    </svg>
  ),
  log: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#a5673a" d="M6 6h12v12H6z" />
      <ellipse cx="18" cy="12" rx="3.5" ry="6" fill="#8a5230" />
      <ellipse cx="6" cy="12" rx="3.5" ry="6" fill="#ecc995" />
      <ellipse cx="6" cy="12" rx="1.6" ry="3" fill="none" stroke="#a5673a" strokeWidth="1.2" />
    </svg>
  ),
};

/** A sack, for the resources without an icon. */
const SACK = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#c9a06a" d="M8.5 7.5h7C19 11 20.5 14 20.5 17c0 3-2 4.5-4.5 4.5H8c-2.5 0-4.5-1.5-4.5-4.5 0-3 1.5-6 5-9.5z" />
    <path fill="#e3c391" d="M7.5 2.5 9.5 6h5l2-3.5-2.5 1-2-1-2 1z" />
    <path fill="#8a5230" d="M8 5.800h8v2H8z" />
  </svg>
);

export function ResourceIcon({ resources, id }: { resources: ResourceType[]; id: string }) {
  const icon = resources.find((resource) => resource.id === id)?.icon;
  return (icon !== undefined && ICONS[icon]) || SACK;
}
