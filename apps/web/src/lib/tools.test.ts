import {
  listTools,
  PREVIOUS_FIELD,
  putTool,
  readToolState,
  type ToolRecord,
  toolsMap,
} from "@sofa/shared";
import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import {
  deleteTool,
  duplicateTool,
  hasPreviousVersion,
  undeleteTool,
  undoToolChange,
} from "./tools";

function record(id: string, order: number, fields: Partial<ToolRecord> = {}): ToolRecord {
  return {
    id,
    title: id,
    description: "",
    kind: "widget",
    widgetType: "poll",
    config: { question: "Q" },
    html: "",
    status: "ready",
    version: 2,
    order,
    span: 1,
    createdBy: "u1",
    createdAt: order,
    updatedAt: order,
    ...fields,
  };
}

function setup() {
  const doc = new Y.Doc();
  doc.transact(() => {
    putTool(doc, record("a", 1), { "vote:u1": { choices: ["x"] } }).set(PREVIOUS_FIELD, {
      title: "Before",
      description: "",
      kind: "html",
      html: "<p></p>",
    });
    putTool(doc, record("b", 2));
  });
  return doc;
}

const state = (doc: Y.Doc, id: string) => {
  const tool = toolsMap(doc).get(id);
  return tool ? readToolState(tool) : null;
};

describe("deleting a tool", () => {
  it("can be undone with data, place and previous version", () => {
    const doc = setup();
    const before = listTools(doc);
    const deleted = deleteTool(doc, "a");
    expect(listTools(doc).map((tool) => tool.id)).toEqual(["b"]);
    if (!deleted) throw new Error("nothing was deleted");
    undeleteTool(doc, deleted);
    undeleteTool(doc, deleted);
    expect(listTools(doc)).toEqual(before);
    expect(state(doc, "a")).toEqual({ "vote:u1": { choices: ["x"] } });
    expect(hasPreviousVersion(doc, "a")).toBe(true);
    expect(deleteTool(doc, "gone")).toBeNull();
  });

  it("does not bring a tool back as still being built", () => {
    const doc = setup();
    doc.transact(() => toolsMap(doc).get("b")?.set("status", "generating"));
    expect(deleteTool(doc, "b")?.record.status).toBe("ready");
  });
});

describe("duplicating a tool", () => {
  it("copies the data next to the original without linking the two", () => {
    const doc = setup();
    const id = duplicateTool(doc, "a", "u2") as string;
    expect(listTools(doc).map((tool) => tool.title)).toEqual(["a", "a (copy)", "b"]);
    expect(state(doc, id)).toEqual(state(doc, "a"));
    doc.transact(() => (toolsMap(doc).get(id)?.get("state") as Y.Map<unknown>).clear());
    expect(state(doc, "a")).toEqual({ "vote:u1": { choices: ["x"] } });
    expect(hasPreviousVersion(doc, id)).toBe(false);
  });

  it("refuses tools that are being built and keeps the title within its limit", () => {
    const doc = setup();
    doc.transact(() => {
      toolsMap(doc).get("a")?.set("status", "generating");
      toolsMap(doc).get("b")?.set("title", "x".repeat(120));
    });
    expect(duplicateTool(doc, "a", "u1")).toBeNull();
    const id = duplicateTool(doc, "b", "u1");
    const title = listTools(doc).find((tool) => tool.id === id)?.title ?? "";
    expect(title).toHaveLength(120);
    expect(title.endsWith(" (copy)")).toBe(true);
  });
});

it("switches to the previous version and back", () => {
  const doc = setup();
  undoToolChange(doc, "a");
  expect(listTools(doc)[0]).toMatchObject({ title: "Before", kind: "html", version: 3 });
  undoToolChange(doc, "a");
  expect(listTools(doc)[0]).toMatchObject({ title: "a", kind: "widget", version: 4 });
});
