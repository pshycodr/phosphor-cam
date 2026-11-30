import { handleMessage } from "./handlers";
import type { ToStudioWorker } from "./protocol";
import { createWorkerState } from "./state";

const state = createWorkerState();

self.onmessage = async (event: MessageEvent<ToStudioWorker>) => {
  const msg = event.data;

  try {
    await handleMessage(msg, state);
  } catch (err) {
    self.postMessage({
      type: "error",
      message: err instanceof Error ? err.message : String(err),
      id: "id" in msg ? msg.id : undefined,
    });
  }
};
