declare module "cloudflare:node" {
  import type { Server } from "node:http";
  export function httpServerHandler(options: { port: number } | Server): {
    fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response>;
  };
}

declare module "cloudflare:workers" {
  export const env: Record<string, unknown>;
}
