export const logger = {
  info(message: string, context?: unknown) {
    console.info(`[informdock] ${message}`, context ?? "");
  },
  warn(message: string, context?: unknown) {
    console.warn(`[informdock] ${message}`, context ?? "");
  },
  error(message: string, context?: unknown) {
    console.error(`[informdock] ${message}`, context ?? "");
  },
};
