import { chatArray, patchChatMessage, patchTool, toolsMap } from "@sofa/shared";
import type * as Y from "yjs";

export const INTERRUPTED_TEXT =
  "This request was interrupted because the server restarted. Try again.";

/**
 * Settle work a previous process left unfinished: requests still marked "pending" and tools
 * still marked "generating" would otherwise wait forever. Only call this before the current
 * process has started any generation in the document. Returns true when something changed.
 */
export function recoverInterrupted(doc: Y.Doc): boolean {
  const pending = chatArray(doc)
    .toArray()
    .filter((message) => message.status === "pending")
    .map((message) => message.id);
  const generating: string[] = [];
  for (const [id, tool] of toolsMap(doc)) {
    if (tool.get("status") === "generating") generating.push(id);
  }
  if (pending.length === 0 && generating.length === 0) return false;

  doc.transact(() => {
    for (const id of pending) {
      patchChatMessage(doc, id, { status: "error", text: INTERRUPTED_TEXT });
    }
    const tools = toolsMap(doc);
    for (const id of generating) {
      const tool = tools.get(id);
      const empty = tool?.get("kind") !== "widget" && !tool?.get("html");
      // a card that never got content is only a placeholder
      if (empty) tools.delete(id);
      else patchTool(doc, id, { status: "ready" });
    }
  });
  return true;
}
