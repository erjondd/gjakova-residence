import demo from "./demo";
import gjakova from "./gjakova";
import type { ClientConfig } from "./types";

/**
 * Every client (building) this codebase can run as. Each deployment picks one with NEXT_PUBLIC_CLIENT,
 * e.g. NEXT_PUBLIC_CLIENT=demo. To add a client, create src/clients/<id>.ts and register it here.
 */
const clients: Record<string, ClientConfig> = { gjakova, demo };

const requested = process.env.NEXT_PUBLIC_CLIENT || "gjakova";
if (!clients[requested]) {
  throw new Error(`Unknown NEXT_PUBLIC_CLIENT "${requested}". Known clients: ${Object.keys(clients).join(", ")}.`);
}

export const client: ClientConfig = clients[requested];
export type { ClientConfig, Localized } from "./types";
