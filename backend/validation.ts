import { z } from "zod";

const nullablePercent = z.number().finite().min(0).max(100).nullable();
const nullableNonNegative = z.number().finite().min(0).nullable();

export const ingestSchema = z.object({
  cpu_pct: nullablePercent,
  memory_pct: nullablePercent,
  load_avg: nullableNonNegative,
  uptime_seconds: nullableNonNegative,
  pools: z
    .array(
      z.object({
        name: z.string().min(1).max(128),
        health: z.string().min(1).max(64),
        usedBytes: nullableNonNegative,
        totalBytes: nullableNonNegative,
      }),
    )
    .max(512),
  alerts: z
    .array(
      z.object({
        level: z.string().min(1).max(64),
        message: z.string().max(2048),
        datetime: z.string().max(64).nullable(),
      }),
    )
    .max(256),
});
