import type { ReactNode } from 'react';

const RESOURCES: Record<string, { name: string; icon: ReactNode }> = {
  food: {
    name: 'Food',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="#f2c14e">
        <path d="M11.2 22V9.5h1.6V22zM12 1.5c1.7 1.6 1.7 4.2 0 6-1.7-1.8-1.7-4.4 0-6zM5.5 6.5c3 0 5 1.5 5.3 4.5-3 0-5-1.5-5.3-4.5zm13 0c-3 0-5 1.5-5.3 4.5 3 0 5-1.5 5.3-4.5zm-13 5.5c3 0 5 1.5 5.3 4.5-3 0-5-1.5-5.3-4.5zm13 0c-3 0-5 1.5-5.3 4.5 3 0 5-1.5 5.3-4.5z" />
      </svg>
    ),
  },
  wood: {
    name: 'Wood',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#a5673a" d="M6 6h12v12H6z" />
        <ellipse cx="18" cy="12" rx="3.5" ry="6" fill="#8a5230" />
        <ellipse cx="6" cy="12" rx="3.5" ry="6" fill="#ecc995" />
        <ellipse cx="6" cy="12" rx="1.6" ry="3" fill="none" stroke="#a5673a" strokeWidth="1.2" />
      </svg>
    ),
  },
};

/** A resource without a name shows its id. */
export function resourceName(resourceId: string): string {
  return RESOURCES[resourceId]?.name ?? resourceId;
}

export function ResourceIcon({ resourceId }: { resourceId: string }) {
  return RESOURCES[resourceId]?.icon ?? null;
}
