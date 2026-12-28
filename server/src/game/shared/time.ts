export function secondsUntil(end: Date, now: Date): number {
  return Math.max(0, (end.getTime() - now.getTime()) / 1000);
}

export function addSeconds(time: Date, seconds: number): Date {
  return new Date(time.getTime() + seconds * 1000);
}
