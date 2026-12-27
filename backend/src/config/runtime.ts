import { AsyncLocalStorage } from "node:async_hooks";
import type { PrismaClient } from "@prisma/client";

export interface QueueBinding {
  send(message: unknown): Promise<void>;
  sendBatch?(messages: Array<{ body: unknown }>): Promise<void>;
}

export interface RuntimeContextStore {
  env: Record<string, string | undefined>;
  isWorker?: boolean;
  hyperdriveConnectionString?: string;
  prisma?: PrismaClient;
  close?: () => Promise<void>;
  notificationQueue?: QueueBinding;
  executionCtx?: {
    waitUntil(promise: Promise<unknown>): void;
  };
}

export const runtimeStore = new AsyncLocalStorage<RuntimeContextStore>();

export function runWithRuntimeContext<T>(store: RuntimeContextStore, fn: () => T): T {
  return runtimeStore.run(store, fn);
}

export function getRuntimeStore(): RuntimeContextStore | undefined {
  return runtimeStore.getStore();
}

export function getRuntimeEnv(name: string): string | undefined {
  const store = runtimeStore.getStore();
  if (store?.env && Object.prototype.hasOwnProperty.call(store.env, name)) {
    return store.env[name];
  }
  return typeof process !== "undefined" ? process.env[name] : undefined;
}
