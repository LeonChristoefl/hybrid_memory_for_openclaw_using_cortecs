import { homedir } from "node:os";
import { join } from "node:path";

export const DECAY_CLASSES = [
  "permanent",
  "stable",
  "active",
  "session",
  "checkpoint",
] as const;
export type DecayClass = (typeof DECAY_CLASSES)[number];

/** TTL defaults in seconds per decay class. null = never expires. */
export const TTL_DEFAULTS: Record<DecayClass, number | null> = {
  permanent: null,
  stable: 90 * 24 * 3600,   // 90 days
  active: 14 * 24 * 3600,   // 14 days
  session: 24 * 3600,       // 24 hours
  checkpoint: 4 * 3600,     // 4 hours
};

export type HybridMemoryConfig = {
  embedding: {
    provider: "cortecs";
    model: string;
    apiKey: string;
    preference: "speed" | "cost" | "balanced";
    dimensions: number;
    baseUrl: string;
  };
  lanceDbPath: string;
  sqlitePath: string;
  autoCapture: boolean;
  autoRecall: boolean;
};

export const MEMORY_CATEGORIES = [
  "preference",
  "fact",
  "decision",
  "entity",
  "other",
] as const;
export type MemoryCategory = (typeof MEMORY_CATEGORIES)[number];

const DEFAULT_MODEL = "bge-multilingual-gemma2";
const DEFAULT_PREFERENCE = "balanced";
const DEFAULT_DIMS = 1024;
const DEFAULT_BASE_URL = "https://api.cortecs.ai/v1/embeddings";
const DEFAULT_LANCE_PATH = join(homedir(), ".openclaw", "memory", "lancedb");
const DEFAULT_SQLITE_PATH = join(homedir(), ".openclaw", "memory", "facts.db");

export function vectorDimsForModel(_model: string, configuredDims?: number): number {
  if (!configuredDims || configuredDims <= 0) {
    throw new Error("embedding.dimensions must be set to the model output size");
  }
  return configuredDims;
}

function resolveEnvVars(value: string): string {
  return value.replace(/\$\{([^}]+)\}/g, (_, envVar) => {
    const envValue = process.env[envVar];
    if (!envValue) throw new Error(`Environment variable ${envVar} is not set`);
    return envValue;
  });
}

export const hybridConfigSchema = {
  parse(value: unknown): HybridMemoryConfig {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error("memory-hybrid config required");
    }
    const cfg = value as Record<string, unknown>;

    const embedding = cfg.embedding as Record<string, unknown> | undefined;
    if (!embedding || typeof embedding.apiKey !== "string") {
      throw new Error("embedding.apiKey is required");
    }

    const model =
      typeof embedding.model === "string" ? embedding.model : DEFAULT_MODEL;

    const preference =
      embedding.preference === "speed" ||
      embedding.preference === "cost" ||
      embedding.preference === "balanced"
        ? embedding.preference
        : DEFAULT_PREFERENCE;

    const dimensions =
      typeof embedding.dimensions === "number"
        ? embedding.dimensions
        : DEFAULT_DIMS;

    return {
      embedding: {
        provider: "cortecs",
        model,
        apiKey: resolveEnvVars(embedding.apiKey),
        preference,
        dimensions,
        baseUrl:
          typeof embedding.baseUrl === "string"
            ? embedding.baseUrl
            : DEFAULT_BASE_URL,
      },
      lanceDbPath:
        typeof cfg.lanceDbPath === "string" ? cfg.lanceDbPath : DEFAULT_LANCE_PATH,
      sqlitePath:
        typeof cfg.sqlitePath === "string" ? cfg.sqlitePath : DEFAULT_SQLITE_PATH,
      autoCapture: cfg.autoCapture !== false,
      autoRecall: cfg.autoRecall !== false,
    };
  },
};
