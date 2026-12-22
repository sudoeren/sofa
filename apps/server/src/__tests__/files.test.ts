import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { type FileInfo, LIMITS, type Material, materialsArray } from "@sofa/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createSpace, type Running, startServer } from "./helpers";

let s: Running;
beforeAll(async () => {
  s = await startServer();
});
afterAll(() => s.server.close());

async function upload(spaceId: string, name = "a.txt"): Promise<Response> {
  const form = new FormData();
  form.set("file", new Blob(["hello"], { type: "text/plain" }), name);
  return fetch(`${s.base}/api/spaces/${spaceId}/files`, { method: "POST", body: form });
}

async function uploaded(spaceId: string): Promise<FileInfo> {
  const res = await upload(spaceId);
  expect(res.status).toBe(201);
  return (await res.json()) as FileInfo;
}

function remove(spaceId: string, fileId: string, token?: string): Promise<Response> {
  return fetch(`${s.base}/api/spaces/${spaceId}/files/${fileId}`, {
    method: "DELETE",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

describe("deleting files", () => {
  it("removes the row and the bytes, only through the file's own space", async () => {
    const space = await createSpace(s.base);
    const other = await createSpace(s.base);
    const file = await uploaded(space.id);
    const onDisk = s.server.files.get(file.fileId)?.path ?? "";
    expect((await remove(other.id, file.fileId)).status).toBe(404);
    expect(fs.existsSync(onDisk)).toBe(true);
    expect((await remove(space.id, file.fileId)).status).toBe(200);
    expect(fs.existsSync(onDisk)).toBe(false);
    expect((await fetch(`${s.base}${file.url}`)).status).toBe(404);
    expect((await remove(space.id, file.fileId)).status).toBe(404);
  });

  it("needs the token of a locked space", async () => {
    const space = await createSpace(s.base, "Locked", "secret");
    expect((await remove(space.id, "whatever")).status).toBe(401);
    expect((await remove(space.id, "whatever", space.token)).status).toBe(404);
  });

  it("frees room taken by files nobody lists anymore, but not by listed or new ones", async () => {
    const space = await createSpace(s.base);
    const ids: string[] = [];
    for (let i = 0; i < LIMITS.filesPerSpace; i++) ids.push((await uploaded(space.id)).fileId);
    expect((await upload(space.id)).status).toBe(409);

    const [listed, unlisted] = ids as [string, string];
    await s.server.docs.transact(space.id, (doc) => {
      const material: Material = {
        id: "m1",
        kind: "file",
        fileId: listed,
        authorId: "u1",
        authorName: "Ada",
        createdAt: 1,
      };
      materialsArray(doc).push([material]);
    });
    const db = new DatabaseSync(path.join(s.dataDir, "sofa.db"));
    db.prepare("UPDATE files SET created_at = 1 WHERE id IN (?, ?)").run(listed, unlisted);
    db.close();

    expect((await upload(space.id)).status).toBe(201);
    expect(s.server.files.get(listed)).not.toBeNull();
    expect(s.server.files.get(unlisted)).toBeNull();
    expect((await upload(space.id)).status).toBe(409);
  });
});

describe("cancelling a request", () => {
  it("passes the message on and answers 404 when nothing is running", async () => {
    const space = await createSpace(s.base);
    const cancel = (id: string) =>
      fetch(`${s.base}/api/spaces/${space.id}/generate/${id}/cancel`, { method: "POST" });
    expect((await cancel("msg-1")).status).toBe(200);
    expect(s.ai.cancelled).toEqual(["msg-1"]);
    expect((await cancel("other")).status).toBe(404);
    const locked = await createSpace(s.base, "Locked", "secret");
    const res = await fetch(`${s.base}/api/spaces/${locked.id}/generate/msg-1/cancel`, {
      method: "POST",
    });
    expect(res.status).toBe(401);
  });
});
