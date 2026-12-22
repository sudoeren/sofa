import { type ChatMessage, colorFor, type ToolRecord } from "@sofa/shared";
import clsx from "clsx";
import { ArrowUpRight, MessagesSquare, RotateCcw, Square, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "../components/Avatar";
import { ApiError, cancelGeneration, generate } from "../lib/api";
import { relativeTime } from "../lib/format";
import { t } from "../lib/i18n";
import { serverText } from "../lib/serverText";
import { useSpace } from "../lib/space";
import { loadAiSettings } from "../lib/storage";
import { useChat } from "../lib/yhooks";

type Props = {
  tools: ToolRecord[];
  onShowTool: (toolId: string) => void;
};

export function Conversation({ tools, onShowTool }: Props) {
  const { doc, me, spaceId } = useSpace();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ id: string; text: string } | null>(null);
  const messages = useChat(doc);
  const endRef = useRef<HTMLLIElement>(null);
  const titles = useMemo(() => new Map(tools.map((tool) => [tool.id, tool.title])), [tools]);
  const last = messages[messages.length - 1];
  const lastKey = last ? `${last.id}:${last.status}` : "";

  // biome-ignore lint/correctness/useExhaustiveDependencies: follow the newest message
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [lastKey]);

  const run = async (id: string, action: () => Promise<unknown>) => {
    if (busyId) return;
    setBusyId(id);
    setProblem(null);
    try {
      await action();
    } catch (cause) {
      // 404 on stop: it finished in the meantime, and the message says so already
      const finished = cause instanceof ApiError && cause.status === 404;
      if (!finished)
        setProblem({ id, text: cause instanceof Error ? cause.message : t("That did not work.") });
    } finally {
      setBusyId(null);
    }
  };

  /** Send the request a failed answer belongs to once more, as this member. */
  const retry = (request: ChatMessage) => {
    const ai = loadAiSettings();
    const toolId = request.toolId && titles.has(request.toolId) ? request.toolId : undefined;
    return generate(spaceId, {
      prompt: request.text,
      ...(toolId ? { toolId } : {}),
      user: { id: me.id, name: me.name },
      ...(ai ? { ai } : {}),
    });
  };

  if (messages.length === 0) {
    return (
      <div className="panel-empty">
        <MessagesSquare size={20} aria-hidden="true" />
        <p className="panel-empty-title">{t("No requests yet")}</p>
        <p>
          {t("What the group asks the AI, and what it did in reply, is kept here for everyone.")}
        </p>
      </div>
    );
  }

  return (
    <ol className="chat" aria-live="polite">
      {messages.map((message, index) => {
        const before = messages[index - 1];
        // a request and its answer are always added together
        const request =
          message.status === "error" && before?.role === "user" && before.text ? before : null;
        return (
          <Message
            key={message.id}
            message={message}
            mine={message.authorId === me.id}
            toolTitle={message.toolId ? titles.get(message.toolId) : undefined}
            onShowTool={onShowTool}
            busy={busyId === message.id}
            problem={problem?.id === message.id ? problem.text : ""}
            onStop={() => run(message.id, () => cancelGeneration(spaceId, message.id))}
            onRetry={request ? () => run(message.id, () => retry(request)) : undefined}
          />
        );
      })}
      <li ref={endRef} className="chat-end" aria-hidden="true" />
    </ol>
  );
}

function Message({
  message,
  mine,
  toolTitle,
  onShowTool,
  busy,
  problem,
  onStop,
  onRetry,
}: {
  message: ChatMessage;
  mine: boolean;
  toolTitle: string | undefined;
  onShowTool: (toolId: string) => void;
  /** stopping or retrying right now */
  busy: boolean;
  problem: string;
  onStop: () => void;
  /** only for failed answers whose request is known */
  onRetry?: () => void;
}) {
  const assistant = message.role === "assistant";
  const pending = message.status === "pending";
  const failed = message.status === "error";
  const name = assistant ? "Sofa" : message.authorName || t("Someone");

  return (
    <li className={clsx("msg", assistant ? "msg-assistant" : "msg-user", failed && "msg-error")}>
      {assistant ? (
        <span className="msg-ai" aria-hidden="true">
          s
        </span>
      ) : (
        <Avatar size="sm" member={{ name, color: colorFor(message.authorId ?? name) }} />
      )}
      <div className="msg-main">
        <div className="msg-head">
          <span className="msg-name">
            {mine && !assistant ? t("{name} (you)", { name }) : name}
          </span>
          <time className="msg-time" dateTime={new Date(message.createdAt).toISOString()}>
            {relativeTime(message.createdAt)}
          </time>
        </div>
        {pending ? (
          <p className="msg-working" role="status">
            <span className="dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span>{serverText(message.text) || t("Working on it")}</span>
          </p>
        ) : (
          <p className="msg-text">
            {failed ? <TriangleAlert size={14} aria-hidden="true" /> : null}
            <span>
              {(assistant ? serverText(message.text) : message.text) ||
                (failed ? t("That did not work.") : t("Done."))}
            </span>
          </p>
        )}
        {message.toolId && toolTitle !== undefined ? (
          <button
            type="button"
            className="msg-tool"
            onClick={() => onShowTool(message.toolId as string)}
          >
            <span>{toolTitle || t("Untitled tool")}</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </button>
        ) : null}
        {assistant && pending ? (
          <button type="button" className="btn btn-xs msg-action" onClick={onStop} disabled={busy}>
            <Square size={11} aria-hidden="true" />
            <span>{t("Stop")}</span>
          </button>
        ) : null}
        {assistant && onRetry ? (
          <button type="button" className="btn btn-xs msg-action" onClick={onRetry} disabled={busy}>
            <RotateCcw size={12} aria-hidden="true" />
            <span>{t("Try again")}</span>
          </button>
        ) : null}
        {problem ? (
          <p className="msg-problem" role="alert">
            {problem}
          </p>
        ) : null}
      </div>
    </li>
  );
}
