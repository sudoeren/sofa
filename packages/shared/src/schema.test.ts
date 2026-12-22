import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import {
  PREVIOUS_FIELD,
  patchTool,
  previousVersion,
  putTool,
  readTool,
  readToolState,
  restorePreviousVersion,
  type ToolRecord,
  toolsMap,
  versionOf,
} from "./schema";

const record: ToolRecord = {
  id: "t1",
  title: "Page",
  description: "after",
  kind: "html",
  html: "<p>new</p>",
  status: "ready",
  version: 4,
  order: 1,
  span: 1,
  createdBy: "u1",
  createdAt: 1,
  updatedAt: 1,
};

function setup() {
  const doc = new Y.Doc();
  const tool = putTool(doc, record, { "vote:u1": "a" });
  return { doc, tool, read: () => readTool(toolsMap(doc).get("t1") as Y.Map<unknown>) };
}

describe("restorePreviousVersion", () => {
  it("swaps the versions, keeps the state and can be repeated", () => {
    const { doc, tool, read } = setup();
    const widget = {
      title: "Poll",
      description: "before",
      kind: "widget" as const,
      widgetType: "poll",
      config: { question: "Q" },
      html: "",
    };
    tool.set(PREVIOUS_FIELD, widget);
    expect(restorePreviousVersion(doc, "t1", 9)).toBe(true);
    expect(read()).toMatchObject({ ...widget, version: 5, updatedAt: 9, status: "ready" });
    expect(readToolState(tool)).toEqual({ "vote:u1": "a" });
    expect(previousVersion(tool)).toEqual(versionOf(record));

    expect(restorePreviousVersion(doc, "t1", 10)).toBe(true);
    expect(read()).toEqual({ ...record, version: 6, updatedAt: 10 });
  });

  it("does nothing without a usable version or while the tool is being changed", () => {
    const { doc, tool, read } = setup();
    expect(restorePreviousVersion(doc, "t1")).toBe(false);
    expect(restorePreviousVersion(doc, "gone")).toBe(false);
    tool.set(PREVIOUS_FIELD, { title: "x", kind: "html", html: "" });
    expect(restorePreviousVersion(doc, "t1")).toBe(false);
    tool.set(PREVIOUS_FIELD, versionOf(record));
    patchTool(doc, "t1", { status: "generating" });
    expect(restorePreviousVersion(doc, "t1")).toBe(false);
    expect(read().version).toBe(4);
  });
});
