import { LIMITS, type MemberInfo, type ToolRecord } from "@sofa/shared";
import clsx from "clsx";
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Ellipsis,
  GripVertical,
  Maximize2,
  MessageSquareText,
  Minimize2,
  Trash2,
  TriangleAlert,
  Undo2,
} from "lucide-react";
import {
  Component,
  type DragEvent,
  memo,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import type * as Y from "yjs";
import { InlineEdit } from "../components/InlineEdit";
import { Menu, MenuItem } from "../components/Menu";
import { rich, t, useLanguage } from "../lib/i18n";
import {
  hasPreviousVersion,
  moveTool,
  renameTool,
  setToolSpan,
  undoToolChange,
} from "../lib/tools";
import { ToolView } from "../runtime";

/** A tool that throws while rendering must not take the space down with it. */
class ToolBoundary extends Component<
  { resetKey: string; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidUpdate(previous: { resetKey: string }) {
    if (previous.resetKey !== this.props.resetKey && this.state.failed) {
      this.setState({ failed: false });
    }
  }

  override render() {
    if (this.state.failed) {
      return (
        <div className="tool-crash" role="alert">
          <TriangleAlert size={18} aria-hidden="true" />
          <p>
            {t(
              "This tool ran into a problem and could not be shown. Ask the AI to change it, or delete it.",
            )}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

type Props = {
  doc: Y.Doc;
  tool: ToolRecord;
  me: MemberInfo;
  members: MemberInfo[];
  theme: "light" | "dark";
  isFirst: boolean;
  isLast: boolean;
  /** the prompt bar is aimed at this tool */
  targeted: boolean;
  /** briefly emphasised after "show me this tool" */
  highlighted: boolean;
  dragging: boolean;
  dropTarget: boolean;
  onChangeWithAi: (toolId: string) => void;
  onDelete: (toolId: string) => void;
  onDuplicate: (toolId: string) => void;
  onDragStart: (toolId: string, event: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
  onDragOver: (toolId: string, event: DragEvent<HTMLElement>) => void;
  onDrop: (toolId: string, event: DragEvent<HTMLElement>) => void;
};

export const ToolCard = memo(function ToolCard({
  doc,
  tool,
  me,
  members,
  theme,
  isFirst,
  isLast,
  targeted,
  highlighted,
  dragging,
  dropTarget,
  onChangeWithAi,
  onDelete,
  onDuplicate,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
}: Props) {
  // memoized, so it has to listen for a new language itself
  useLanguage();
  const [confirming, setConfirming] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
  }, [confirming]);

  const wide = tool.span === 2;
  const generating = tool.status === "generating";

  return (
    <article
      ref={cardRef}
      id={`tool-${tool.id}`}
      className={clsx(
        "tool-card",
        wide && "tool-card-wide",
        targeted && "is-targeted",
        highlighted && "is-highlighted",
        dragging && "is-dragging",
        dropTarget && "is-drop-target",
        menuOpen && "has-menu",
      )}
      aria-label={tool.title || t("Untitled tool")}
      onDragOver={(event) => onDragOver(tool.id, event)}
      onDrop={(event) => onDrop(tool.id, event)}
    >
      {confirming ? (
        <div
          className="tool-confirm"
          role="alertdialog"
          aria-label={t("Delete {title}?", { title: tool.title || t("this tool") })}
          onKeyDown={(event) => {
            if (event.key === "Escape") setConfirming(false);
          }}
        >
          <p>
            {rich("Delete {tool} and everything in it?", {
              tool: <strong>{tool.title || t("this tool")}</strong>,
            })}
          </p>
          <div className="tool-confirm-actions">
            <button
              ref={cancelRef}
              type="button"
              className="btn btn-sm"
              onClick={() => setConfirming(false)}
            >
              {t("Keep")}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-danger"
              onClick={() => onDelete(tool.id)}
            >
              {t("Delete")}
            </button>
          </div>
        </div>
      ) : (
        <header className="tool-head">
          <span
            className="tool-grip"
            draggable
            title={t("Drag to reorder")}
            aria-hidden="true"
            onDragStart={(event) => {
              if (cardRef.current) event.dataTransfer.setDragImage(cardRef.current, 24, 20);
              onDragStart(tool.id, event);
            }}
            onDragEnd={onDragEnd}
          >
            <GripVertical size={16} />
          </span>
          <InlineEdit
            className="tool-title"
            label={t("Tool title")}
            value={tool.title}
            placeholder={t("Untitled tool")}
            maxLength={LIMITS.titleLength}
            onCommit={(title) => renameTool(doc, tool.id, title)}
          />
          <Menu
            label={t("Actions for {title}", { title: tool.title || t("Untitled tool") })}
            icon={<Ellipsis size={18} aria-hidden="true" />}
            onOpenChange={setMenuOpen}
          >
            {(close) => (
              <>
                <MenuItem
                  icon={<MessageSquareText size={16} />}
                  onSelect={() => {
                    close(false);
                    onChangeWithAi(tool.id);
                  }}
                >
                  {t("Change with AI")}
                </MenuItem>
                {hasPreviousVersion(doc, tool.id) ? (
                  <MenuItem
                    icon={<Undo2 size={16} />}
                    disabled={generating}
                    onSelect={() => {
                      close();
                      undoToolChange(doc, tool.id);
                    }}
                  >
                    {t("Switch to previous version")}
                  </MenuItem>
                ) : null}
                <MenuItem
                  icon={<Copy size={16} />}
                  disabled={generating}
                  onSelect={() => {
                    close();
                    onDuplicate(tool.id);
                  }}
                >
                  {t("Duplicate")}
                </MenuItem>
                <MenuItem
                  icon={wide ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                  onSelect={() => {
                    close();
                    setToolSpan(doc, tool.id, wide ? 1 : 2);
                  }}
                >
                  {wide ? t("Make narrower") : t("Make wider")}
                </MenuItem>
                <MenuItem
                  icon={<ArrowLeft size={16} />}
                  disabled={isFirst}
                  onSelect={() => {
                    close();
                    moveTool(doc, tool.id, -1);
                  }}
                >
                  {t("Move earlier")}
                </MenuItem>
                <MenuItem
                  icon={<ArrowRight size={16} />}
                  disabled={isLast}
                  onSelect={() => {
                    close();
                    moveTool(doc, tool.id, 1);
                  }}
                >
                  {t("Move later")}
                </MenuItem>
                <hr className="menu-sep" />
                <MenuItem
                  danger
                  icon={<Trash2 size={16} />}
                  onSelect={() => {
                    close(false);
                    setConfirming(true);
                  }}
                >
                  {t("Delete")}
                </MenuItem>
              </>
            )}
          </Menu>
        </header>
      )}
      <div className="tool-body">
        <ToolBoundary
          resetKey={`${tool.kind}:${tool.widgetType ?? ""}:${tool.version}:${tool.status}`}
        >
          <ToolView doc={doc} toolId={tool.id} me={me} members={members} theme={theme} />
        </ToolBoundary>
      </div>
    </article>
  );
});
