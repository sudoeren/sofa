import type {
  CreateSpaceBody,
  FileInfo,
  GenerateBody,
  GenerateResponse,
  LinkPreview,
  ServerConfig,
  SpaceExport,
  SpaceInfo,
  UnlockResponse,
  UserRef,
  UseTemplateResponse,
} from "@sofa/shared";
import { lang, msg, t } from "./i18n";
import { serverText } from "./serverText";
import { getSpaceToken } from "./storage";

/** An error response from the server, or a failed request (status 0). */
export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const FALLBACK: Record<number, string> = {
  400: msg("The server did not accept that request."),
  401: msg("This space is locked. Unlock it again to continue."),
  403: msg("That is not allowed. If the space is locked, the password may be wrong."),
  404: msg("Not found."),
  413: msg("That is too large."),
  429: msg("Too many requests. Wait a moment and try again."),
};

type Options = {
  method?: "GET" | "POST" | "DELETE";
  /** JSON body */
  json?: unknown;
  /** multipart body */
  form?: FormData;
  /** adds the stored bearer token of this space, when there is one */
  spaceId?: string;
  signal?: AbortSignal;
};

async function request<T>(path: string, options: Options = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  let body: BodyInit | undefined;
  if (options.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.json);
  } else if (options.form) {
    body = options.form;
  }
  if (options.spaceId) {
    const token = getSpaceToken(options.spaceId);
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? (body === undefined ? "GET" : "POST"),
      headers,
      body,
      signal: options.signal,
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") throw cause;
    throw new ApiError(t("Could not reach the server. Check your connection and try again."), 0);
  }

  let payload: unknown = null;
  try {
    const text = await response.text();
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const fromServer =
      payload &&
      typeof payload === "object" &&
      typeof (payload as { error?: unknown }).error === "string"
        ? (payload as { error: string }).error
        : "";
    throw new ApiError(
      serverText(fromServer) ||
        t(FALLBACK[response.status] ?? "") ||
        t("Something went wrong ({status}).", { status: response.status }),
      response.status,
    );
  }
  return payload as T;
}

const enc = encodeURIComponent;

export function getConfig(signal?: AbortSignal): Promise<ServerConfig> {
  return request<ServerConfig>("/config", { signal });
}

export function createSpace(body: CreateSpaceBody): Promise<SpaceInfo> {
  return request<SpaceInfo>("/spaces", { json: body });
}

export function getSpace(spaceId: string, signal?: AbortSignal): Promise<SpaceInfo> {
  return request<SpaceInfo>(`/spaces/${enc(spaceId)}`, { signal });
}

export function unlockSpace(spaceId: string, password: string): Promise<UnlockResponse> {
  return request<UnlockResponse>(`/spaces/${enc(spaceId)}/unlock`, { json: { password } });
}

export function generate(spaceId: string, body: GenerateBody): Promise<GenerateResponse> {
  return request<GenerateResponse>(`/spaces/${enc(spaceId)}/generate`, {
    json: { ...body, lang: lang() },
    spaceId,
  });
}

/** Stop a waiting or running request, by the id of its assistant message. */
export function cancelGeneration(spaceId: string, messageId: string): Promise<unknown> {
  return request(`/spaces/${enc(spaceId)}/generate/${enc(messageId)}/cancel`, {
    method: "POST",
    spaceId,
  });
}

export function applyTemplate(
  spaceId: string,
  templateId: string,
  user: UserRef,
): Promise<UseTemplateResponse> {
  return request<UseTemplateResponse>(`/spaces/${enc(spaceId)}/templates/${enc(templateId)}`, {
    json: { user, lang: lang() },
    spaceId,
  });
}

export function uploadFile(spaceId: string, file: File): Promise<FileInfo> {
  const form = new FormData();
  form.append("file", file, file.name);
  return request<FileInfo>(`/spaces/${enc(spaceId)}/files`, { form, spaceId });
}

export function deleteFile(spaceId: string, fileId: string): Promise<unknown> {
  return request(`/spaces/${enc(spaceId)}/files/${enc(fileId)}`, { method: "DELETE", spaceId });
}

export function previewLink(spaceId: string, url: string): Promise<LinkPreview> {
  return request<LinkPreview>(`/spaces/${enc(spaceId)}/links`, { json: { url }, spaceId });
}

/** Download or thumbnail URL of an uploaded file; locked spaces need the token in the query. */
export function fileUrl(fileId: string, spaceId: string): string {
  const token = getSpaceToken(spaceId);
  const base = `/api/files/${enc(fileId)}`;
  return token ? `${base}?t=${enc(token)}` : base;
}

/** Create a new space from one of the server's examples. */
export function openExample(exampleId: string, user: UserRef): Promise<SpaceInfo> {
  return request<SpaceInfo>(`/examples/${enc(exampleId)}`, { json: { user, lang: lang() } });
}

/** The whole space as an export file (tools, state, materials, conversation). */
export function exportSpace(spaceId: string): Promise<SpaceExport> {
  return request<SpaceExport>(`/spaces/${enc(spaceId)}/export`, { spaceId });
}

/** Create a new space from an export file. */
export function importSpace(data: SpaceExport): Promise<SpaceInfo> {
  return request<SpaceInfo>("/import", { json: data });
}
