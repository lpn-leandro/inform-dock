export const logger = {
  info(message: string, context?: unknown) {
    console.info(`[info-desk] ${message}`, context ?? "");
  },
  warn(message: string, context?: unknown) {
    console.warn(`[info-desk] ${message}`, context ?? "");
  },
  error(message: string, context?: unknown) {
    console.error(`[info-desk] ${message}`, context ?? "");
  },
};
