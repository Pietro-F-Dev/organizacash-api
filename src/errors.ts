/** An error whose message is safe to show to the user. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** The app reads `message`; `error` is kept for anything already using it. */
export const errorBody = (message: string) => ({ error: message, message });
