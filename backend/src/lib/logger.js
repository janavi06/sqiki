export const logger = Object.fromEntries(
  ['info', 'warn', 'error'].map((level) => [
    level,
    (message) => console[level](new Date().toISOString(), level, message),
  ]),
);
