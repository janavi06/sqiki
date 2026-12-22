export class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}
export function requireThat(ok, message, status = 400) {
  if (!ok) throw new AppError(message, status);
}
