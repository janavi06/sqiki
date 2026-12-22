// Single error boundary for every HTTP controller.
export function handle(action) {
  return async function requestHandler(req, res, next) {
    try {
      await action(req, res);
    } catch (error) {
      next(error);
    }
  };
}
