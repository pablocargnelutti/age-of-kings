const UNITS = [
  { name: 'd', seconds: 86_400 },
  { name: 'h', seconds: 3600 },
  { name: 'min', seconds: 60 },
  { name: 's', seconds: 1 },
];

/** The two biggest parts of a time, such as "2 d 4 h" or "1 min 30 s". Parts of a second count as a whole one. */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  const first = UNITS.findIndex((unit) => total >= unit.seconds);
  if (first === -1) return '0 s';
  const { name, seconds: size } = UNITS[first]!;
  const next = UNITS[first + 1];
  const rest = next ? Math.floor((total % size) / next.seconds) : 0;
  const main = `${Math.floor(total / size)} ${name}`;
  return rest ? `${main} ${rest} ${next!.name}` : main;
}
