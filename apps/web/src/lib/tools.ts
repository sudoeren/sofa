import {
  LIMITS,
  metaMap,
  newId,
  PREVIOUS_FIELD,
  patchTool,
  previousVersion,
  putTool,
  readTool,
  readToolState,
  restorePreviousVersion,
  type ToolRecord,
  type ToolState,
  type ToolVersion,
  toolsMap,
} from "@sofa/shared";
import type * as Y from "yjs";

/** Edits the shell makes to tool records and space meta. Each one is a single transaction. */

function orderedIds(doc: Y.Doc): string[] {
  const rows: { id: string; order: number; createdAt: number }[] = [];
  for (const [id, tool] of toolsMap(doc)) {
    const order = tool.get("order");
    const createdAt = tool.get("createdAt");
    rows.push({
      id,
      order: typeof order === "number" ? order : 0,
      createdAt: typeof createdAt === "number" ? createdAt : 0,
    });
  }
  rows.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  return rows.map((row) => row.id);
}

function writeOrder(doc: Y.Doc, ids: string[]): void {
  const tools = toolsMap(doc);
  ids.forEach((id, index) => {
    const tool = tools.get(id);
    if (tool && tool.get("order") !== index + 1) tool.set("order", index + 1);
  });
}

export function setSpaceTitle(doc: Y.Doc, title: string): void {
  const cleaned = title.trim().slice(0, LIMITS.titleLength);
  if (!cleaned) return;
  doc.transact(() => metaMap(doc).set("title", cleaned));
}

export function renameTool(doc: Y.Doc, id: string, title: string): void {
  const cleaned = title.trim().slice(0, LIMITS.titleLength);
  if (!cleaned) return;
  doc.transact(() => patchTool(doc, id, { title: cleaned, updatedAt: Date.now() }));
}

export function setToolSpan(doc: Y.Doc, id: string, span: 1 | 2): void {
  doc.transact(() => patchTool(doc, id, { span }));
}

/** Move a tool one place earlier (-1) or later (+1). */
export function moveTool(doc: Y.Doc, id: string, direction: -1 | 1): void {
  doc.transact(() => {
    const ids = orderedIds(doc);
    const from = ids.indexOf(id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= ids.length) return;
    ids.splice(from, 1);
    ids.splice(to, 0, id);
    writeOrder(doc, ids);
  });
}

/** Move a tool to the position currently held by another tool. */
export function moveToolTo(doc: Y.Doc, id: string, targetId: string): void {
  if (id === targetId) return;
  doc.transact(() => {
    const ids = orderedIds(doc);
    const from = ids.indexOf(id);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    ids.splice(from, 1);
    ids.splice(to, 0, id);
    writeOrder(doc, ids);
  });
}

/** Everything needed to put a deleted tool back. */
export type DeletedTool = { record: ToolRecord; state: ToolState; previous: ToolVersion | null };

/** Delete a tool; returns what was deleted, or null when it was already gone. */
export function deleteTool(doc: Y.Doc, id: string): DeletedTool | null {
  const tool = toolsMap(doc).get(id);
  if (!tool) return null;
  const record = readTool(tool);
  // a request that was changing it will not come back to finish the job
  if (record.status === "generating") record.status = "ready";
  const deleted = structuredClone({
    record,
    state: readToolState(tool),
    previous: previousVersion(tool),
  });
  doc.transact(() => toolsMap(doc).delete(id));
  return deleted;
}

export function undeleteTool(doc: Y.Doc, deleted: DeletedTool): void {
  if (toolsMap(doc).has(deleted.record.id)) return;
  doc.transact(() => {
    const tool = putTool(doc, deleted.record, deleted.state);
    if (deleted.previous) tool.set(PREVIOUS_FIELD, deleted.previous);
  });
}

/** Copy a tool with its data and place the copy right after it. Returns the new id. */
export function duplicateTool(doc: Y.Doc, id: string, createdBy: string): string | null {
  const tool = toolsMap(doc).get(id);
  if (!tool || tool.get("status") === "generating") return null;
  const copyId = newId();
  const now = Date.now();
  const { record, state } = structuredClone({
    record: readTool(tool),
    state: readToolState(tool),
  });
  const suffix = " (copy)";
  doc.transact(() => {
    const ids = orderedIds(doc);
    ids.splice(ids.indexOf(id) + 1, 0, copyId);
    putTool(
      doc,
      {
        ...record,
        id: copyId,
        title: `${record.title.slice(0, LIMITS.titleLength - suffix.length)}${suffix}`,
        createdBy,
        createdAt: now,
        updatedAt: now,
      },
      state,
    );
    writeOrder(doc, ids);
  });
  return copyId;
}

export function hasPreviousVersion(doc: Y.Doc, id: string): boolean {
  const tool = toolsMap(doc).get(id);
  return tool ? previousVersion(tool) !== null : false;
}

/** Undo the last AI change of a tool; doing it again brings the change back. */
export function undoToolChange(doc: Y.Doc, id: string): void {
  doc.transact(() => restorePreviousVersion(doc, id));
}
