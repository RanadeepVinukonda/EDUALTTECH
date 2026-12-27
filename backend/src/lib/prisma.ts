import { PrismaClient } from "@prisma/client";
import { getRuntimeStore } from "../config/runtime.js";

export interface WorkerPrismaHandle {
  client: PrismaClient;
  close: () => Promise<void>;
}

export type WorkerPrismaFactory = (connectionString: string) => WorkerPrismaHandle;

let nodePrisma: PrismaClient | null = null;
let workerFactory: WorkerPrismaFactory | null = null;

export function registerWorkerPrismaFactory(factory: WorkerPrismaFactory): void {
  workerFactory = factory;
}

export function createWorkerPrismaForContext(connectionString: string): WorkerPrismaHandle {
  if (!workerFactory) {
    throw new Error("Worker Prisma factory is not registered");
  }
  return workerFactory(connectionString);
}

function resolvePrisma(): PrismaClient {
  const store = getRuntimeStore();
  if (store) {
    if (store.prisma) return store.prisma;
    if (store.hyperdriveConnectionString && workerFactory) {
      const handle = workerFactory(store.hyperdriveConnectionString);
      store.prisma = handle.client;
      store.close = handle.close;
      return handle.client;
    }
  }

  nodePrisma ??= new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
  return nodePrisma;
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = resolvePrisma();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

export async function disconnectNodePrisma(): Promise<void> {
  if (nodePrisma) {
    await nodePrisma.$disconnect();
    nodePrisma = null;
  }
}
