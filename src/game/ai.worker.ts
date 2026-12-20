// Runs the CPU's move search off the main thread so the board keeps animating
// at full speed while the rival "thinks".
import { computeAIMove, type AIRequest, type AIResponse } from "./aiShared";

self.onmessage = (e: MessageEvent<AIRequest>) => {
  const req = e.data;
  let res: AIResponse;
  try {
    res = { id: req.id, move: computeAIMove(req) };
  } catch (err) {
    res = { id: req.id, move: null, error: String(err) };
  }
  (self as unknown as { postMessage: (m: AIResponse) => void }).postMessage(res);
};
