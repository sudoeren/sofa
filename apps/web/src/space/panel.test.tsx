import { type ChatMessage, chatArray, type Material, materialsArray } from "@sofa/shared";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";
import { StaticSpaceProvider } from "../lib/space";
import { Conversation } from "./Conversation";
import { Materials } from "./Materials";

const SPACE = "abcdefghijklmnopqrstu";
const me = { id: "u1", name: "Deniz", color: "#c2410c" };
const fetchMock = vi.fn<typeof fetch>();
let doc: Y.Doc;

function show(children: ReactNode) {
  return render(
    <StaticSpaceProvider
      value={{ spaceId: SPACE, doc, status: "connected", synced: true, me, members: [me] }}
    >
      {children}
    </StaticSpaceProvider>,
  );
}

function answer(status: ChatMessage["status"], text = ""): ChatMessage[] {
  return [
    {
      id: "q1",
      role: "user",
      text: "a poll",
      authorId: "u2",
      authorName: "Ada",
      toolId: "gone",
      status: "done",
      createdAt: 1,
    },
    { id: "a1", role: "assistant", text, status, createdAt: 2 },
  ];
}

const calls = () =>
  fetchMock.mock.calls.map(([url, init]) => `${init?.method} ${String(url).split(SPACE)[1]}`);

beforeEach(() => {
  doc = new Y.Doc();
  window.localStorage.clear();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Conversation", () => {
  it("stops a running request and stays quiet when it has just finished", async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(async () => new Response('{"error":"late"}', { status: 404 }));
    chatArray(doc).push(answer("pending"));
    show(<Conversation tools={[]} onShowTool={() => {}} />);
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Stop" }));
    expect(calls()).toEqual(["POST /generate/a1/cancel"]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("sends a failed request again as this member, without a tool that is gone", async () => {
    const user = userEvent.setup();
    chatArray(doc).push(answer("error", "It broke."));
    show(<Conversation tools={[]} onShowTool={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(calls()).toEqual(["POST /generate"]);
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      prompt: "a poll",
      user: { id: "u1", name: "Deniz" },
      lang: "en",
    });
  });

  it("says why a retry did not go through", async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(
      async () => new Response('{"error":"Slow down"}', { status: 429 }),
    );
    chatArray(doc).push(answer("error"));
    show(<Conversation tools={[]} onShowTool={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Slow down");
  });
});

const base = { authorId: "u2", authorName: "Ada", createdAt: 1 };
const note: Material = { ...base, id: "n1", kind: "note", text: "Friday" };
const file: Material = { ...base, id: "f1", kind: "file", fileId: "file-1", fileName: "a.txt" };

describe("Materials", () => {
  it("edits a note in place and keeps its author", async () => {
    const user = userEvent.setup();
    materialsArray(doc).push([note, file]);
    show(<Materials />);
    await user.click(screen.getByRole("button", { name: "Edit note" }));
    const field = screen.getByLabelText("Edit note", { selector: "textarea" });
    await user.clear(field);
    await user.type(field, "Saturday");
    await user.click(screen.getByRole("button", { name: "Save note" }));
    expect(materialsArray(doc).toArray()).toEqual([{ ...note, text: "Saturday" }, file]);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("does not leave an abandoned edit behind as a draft", async () => {
    const user = userEvent.setup();
    materialsArray(doc).push([note]);
    show(<Materials />);
    await user.click(screen.getByRole("button", { name: "Edit note" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Note" }));
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("");
  });

  it("keeps the text when the note was deleted by someone else meanwhile", async () => {
    const user = userEvent.setup();
    materialsArray(doc).push([note]);
    show(<Materials />);
    await user.click(screen.getByRole("button", { name: "Edit note" }));
    materialsArray(doc).delete(0, 1);
    await user.click(await screen.findByRole("button", { name: "Save note" }));
    expect(materialsArray(doc).toArray()).toMatchObject([{ text: "Friday", authorId: "u1" }]);
  });

  it("deletes the stored file together with its entry", async () => {
    const user = userEvent.setup();
    materialsArray(doc).push([file]);
    show(<Materials />);
    await user.click(screen.getByRole("button", { name: "Delete material" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(materialsArray(doc).length).toBe(0);
    await waitFor(() => expect(calls()).toEqual(["DELETE /files/file-1"]));
  });
});
