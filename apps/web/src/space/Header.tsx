import { LIMITS, type MemberInfo } from "@sofa/shared";
import clsx from "clsx";
import { Lock, PanelRight, Plus, Settings } from "lucide-react";
import { Link } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { Wordmark } from "../components/Brand";
import { InlineEdit } from "../components/InlineEdit";
import { t } from "../lib/i18n";
import { InvitePopover } from "./InvitePopover";

const MAX_AVATARS = 5;

type Props = {
  title: string;
  locked: boolean;

  me: MemberInfo;
  members: MemberInfo[];
  panelOpen: boolean;
  onRenameSpace: (title: string) => void;
  onTogglePanel: () => void;
  onOpenSettings: () => void;
  onOpenGallery: () => void;
  /** the member copied or shared the invite link */
  onInvited?: () => void;
};

export function Header({
  title,
  locked,
  me,
  members,
  panelOpen,
  onRenameSpace,
  onTogglePanel,
  onOpenSettings,
  onOpenGallery,
  onInvited,
}: Props) {
  const shown = members.slice(0, MAX_AVATARS);
  const hidden = members.slice(MAX_AVATARS);

  return (
    <header className="space-header">
      <div className="space-header-start">
        <Link className="brand brand-compact" to="/" aria-label={t("Sofa home")}>
          <Wordmark size={18} />
        </Link>
        <div className="space-title-wrap">
          <InlineEdit
            className="space-title"
            label={t("Space title")}
            value={title}
            placeholder={t("Untitled space")}
            maxLength={LIMITS.titleLength}
            onCommit={onRenameSpace}
          />
          {locked ? (
            <div className="space-sub">
              <span className="space-locked" title={t("This space is protected with a password")}>
                <Lock size={12} aria-hidden="true" />
                {t("Locked")}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      <div className="space-header-end">
        <ul
          className="members"
          aria-label={t("{length} in this space", { length: members.length })}
        >
          {shown.map((member) => (
            <li
              key={member.id}
              className="member"
              data-tip={
                member.id === me.id ? t("{name} (you)", { name: member.name }) : member.name
              }
            >
              <button
                type="button"
                className="member-focus"
                aria-label={
                  member.id === me.id ? t("{name} (you)", { name: member.name }) : member.name
                }
              >
                <Avatar member={member} />
              </button>
            </li>
          ))}
          {hidden.length > 0 ? (
            <li className="member" data-tip={hidden.map((member) => member.name).join(", ")}>
              <button
                type="button"
                className="member-focus"
                aria-label={t("{length} more: {join}", {
                  length: hidden.length,
                  join: hidden.map((member) => member.name).join(", "),
                })}
              >
                <span className="avatar avatar-more" aria-hidden="true">
                  +{hidden.length}
                </span>
              </button>
            </li>
          ) : null}
        </ul>

        <button
          type="button"
          className="btn btn-add"
          onClick={onOpenGallery}
          aria-label={t("Add tool")}
        >
          <Plus size={16} aria-hidden="true" />
          <span className="hide-narrow">{t("Add tool")}</span>
        </button>

        <InvitePopover title={title} locked={locked} onInvited={onInvited} />

        <button
          type="button"
          className="icon-btn"
          aria-label={t("Settings")}
          title={t("Settings")}
          onClick={onOpenSettings}
        >
          <Settings size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={clsx("icon-btn", panelOpen && "is-active")}
          aria-label={
            panelOpen ? t("Hide materials and conversation") : t("Show materials and conversation")
          }
          title={t("Materials and conversation")}
          aria-pressed={panelOpen}
          onClick={onTogglePanel}
        >
          <PanelRight size={18} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
