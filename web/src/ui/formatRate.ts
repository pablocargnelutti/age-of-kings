/** An amount per minute, with one decimal only when it has one. */
export function formatRate(perMinute: number): string {
  return String(Math.round(perMinute * 10) / 10);
}
