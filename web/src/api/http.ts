/** The server rejected a request. */
export class HttpError extends Error {
  override name = 'HttpError';
  readonly status: number;
  /** What the server answered, or `undefined` if it was not JSON. */
  readonly answer: unknown;

  constructor(url: string, status: number, answer: unknown) {
    super(`${url} answered ${status}`);
    this.status = status;
    this.answer = answer;
  }
}

export async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, options);
  const answer: unknown = await response.json().catch(() => undefined);
  if (!response.ok) throw new HttpError(url, response.status, answer);
  return answer as T;
}

let notifySignedOut: () => void = () => {};

/** `listener` is called when the server no longer knows who the player is, for example because the session ended. */
export function onSignedOut(listener: () => void): () => void {
  notifySignedOut = listener;
  return () => {
    notifySignedOut = () => {};
  };
}

/** For everything that only players who signed in can ask for. */
export async function requestAsPlayer<T>(url: string, options?: RequestInit): Promise<T> {
  try {
    return await requestJson<T>(url, options);
  } catch (error) {
    if (error instanceof HttpError && error.status === 401) notifySignedOut();
    throw error;
  }
}
