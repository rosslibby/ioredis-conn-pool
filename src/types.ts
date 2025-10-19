import type { Options as PoolOptions } from 'generic-pool';
import type { Redis, RedisOptions } from 'ioredis';
import { RedisPool } from '.';

export interface RedisPoolOptions {
  redis: RedisOptions;
  pool: PoolOptions;
  customLogger: ILogger;
}

export interface ILogger {
  error(...args: any[]): void;
  warn(...args: any[]): void;
  info(...args: any[]): void;
  debug(...args: any[]): void;
}

export type PoolClients = Record<string, RedisPool>;
export type RedisClients = Record<string, Redis>;

export {
  PoolOptions,
  RedisOptions
};
