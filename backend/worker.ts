import { app } from "./app";
import { buildRetentionBatch } from "./retention";
import type { Env } from "./types";

export default {
  fetch: app.fetch,
  scheduled(
    _controller: ScheduledController,
    env: Env,
    context: ExecutionContext,
  ) {
    context.waitUntil(
      env.DB.batch(
        buildRetentionBatch(env.DB, Math.floor(Date.now() / 1000)),
      ).then(() => undefined),
    );
  },
};
