import type { LogLevelName } from '../config/config.js';

const LEVELS: Record<LogLevelName, number> = { error: 0, warn: 1, info: 2, debug: 3 };

/**
 * Writes to stderr only: stdout carries the MCP protocol, and anything else written there
 * breaks the client connection. The level is set at startup from the validated config.
 */
class Logger {
  private level: number = LEVELS.info;

  setLevel(level: LogLevelName): void {
    this.level = LEVELS[level];
  }

  private log(level: LogLevelName, message: string, ...args: unknown[]): void {
    if (LEVELS[level] <= this.level) {
      console.error(`[${new Date().toISOString()}] [${level.toUpperCase()}] ${message}`, ...args);
    }
  }

  error(message: string, ...args: unknown[]): void {
    this.log('error', message, ...args);
  }

  warn(message: string, ...args: unknown[]): void {
    this.log('warn', message, ...args);
  }

  info(message: string, ...args: unknown[]): void {
    this.log('info', message, ...args);
  }

  debug(message: string, ...args: unknown[]): void {
    this.log('debug', message, ...args);
  }
}

export const logger = new Logger();
