import type { ToolState } from "@sofa/shared";
import type { ScoreboardConfig } from "@sofa/widgets";
import { ArrowDownWideNarrow, Minus, Pencil, Plus, RotateCcw, Trash2, Trophy } from "lucide-react";
import { type FormEvent, useState } from "react";
import { asRecord, entriesWithPrefix, InlineEdit, newKeyId } from "./shared";
import type { WidgetProps } from "./types";
import "./common.css";
import "./scoreboard.css";
import { t } from "../lib/i18n";

type Entry = { id: string; name: string; at: number };
type Row = Entry & { total: number; rank: number };

const MAX_ENTRIES = 100;
const MAX_POINTS = 1_000_000_000;

function readEntries(config: ScoreboardConfig, data: ToolState): Entry[] {
  const out: Entry[] = [];
  const seen = new Set<string>();
  const nameOf = (value: unknown) => {
    const name = asRecord(value)?.name;
    return typeof name === "string" ? name.trim().slice(0, 60) : "";
  };
  for (const entry of config.entries ?? []) {
    seen.add(entry.id);
    if (data[`removed:${entry.id}`] === true) continue;
    out.push({ id: entry.id, name: nameOf(data[`entry:${entry.id}`]) || entry.name, at: 0 });
  }
  const added: Entry[] = [];
  for (const [id, value] of entriesWithPrefix(data, "entry:")) {
    const name = nameOf(value);
    if (seen.has(id) || data[`removed:${id}`] === true || !name) continue;
    const at = asRecord(value)?.createdAt;
    added.push({ id, name, at: typeof at === "number" ? at : 0 });
  }
  added.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  return out.concat(added).slice(0, MAX_ENTRIES);
}

/** Entries with their total and rank; equal totals share a rank. */
export function readRows(config: ScoreboardConfig, data: ToolState): Row[] {
  const totals = new Map<string, number>();
  for (const [key, value] of entriesWithPrefix(data, "points:")) {
    const id = key.slice(0, key.indexOf(":"));
    if (id && typeof value === "number" && Number.isFinite(value))
      totals.set(id, (totals.get(id) ?? 0) + value);
  }
  const rows = readEntries(config, data).map((entry) => ({
    ...entry,
    total: totals.get(entry.id) ?? 0,
  }));
  const better = (a: number, b: number) => (config.lowestWins ? a < b : a > b);
  return rows.map((row) => ({
    ...row,
    rank: 1 + rows.filter((other) => better(other.total, row.total)).length,
  }));
}

export function Scoreboard({ config, data, set, del, me }: WidgetProps<ScoreboardConfig>) {
  const [editing, setEditing] = useState(false);
  const [sorted, setSorted] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [draft, setDraft] = useState("");

  const rows = readRows(config, data);
  const started = rows.some((row) => row.total !== 0);
  // Sorting is a choice: rows that jump while people tap make them hit the wrong one.
  const shown = sorted ? [...rows].sort((a, b) => a.rank - b.rank) : rows;

  function give(row: Row, points: number) {
    const key = `points:${row.id}:${me.id}`;
    const own = typeof data[key] === "number" ? data[key] : 0;
    const next = Math.max(-MAX_POINTS, Math.min(MAX_POINTS, own + points));
    if (next === 0) del(key);
    else set(key, next);
  }

  function add(event: FormEvent) {
    event.preventDefault();
    const name = draft.trim().slice(0, 60);
    if (!name || rows.length >= MAX_ENTRIES) return;
    set(`entry:${newKeyId()}`, { name, createdAt: Date.now(), by: me.id });
    setDraft("");
  }

  return (
    <div className="w-root sb-root">
      {config.target || config.lowestWins ? (
        <div className="w-small w-muted">
          {[
            config.target ? t("First to {target}", { target: config.target }) : "",
            config.lowestWins ? t("Lowest total wins") : "",
          ]
            .filter(Boolean)
            .join(", ")}
        </div>
      ) : null}

      {rows.length === 0 ? (
        <div className="w-empty">
          {config.allowAdd ? t("No players yet. Add the first one below.") : t("No players yet.")}
        </div>
      ) : (
        <ol className="sb-list">
          {shown.map((row) => {
            const reached = config.target !== undefined && row.total >= config.target;
            const leading = started && row.rank === 1;
            if (editing) {
              return (
                <li key={row.id} className="sb-row">
                  <InlineEdit
                    className="w-grow"
                    value={row.name}
                    onCommit={(name) =>
                      set(`entry:${row.id}`, { name, createdAt: row.at || Date.now(), by: me.id })
                    }
                    ariaLabel={t("Rename {name}", { name: row.name })}
                    maxLength={60}
                    required
                  />
                  <button
                    type="button"
                    className="w-icon-btn"
                    aria-label={t("Remove {name}", { name: row.name })}
                    onClick={() => set(`removed:${row.id}`, true)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </li>
              );
            }
            return (
              <li key={row.id} className={`sb-row${leading ? " is-leading" : ""}`}>
                <span
                  className="sb-rank w-num"
                  title={started ? t("Place {rank}", { rank: row.rank }) : undefined}
                >
                  {started ? row.rank : ""}
                </span>
                <span className="sb-name">
                  {row.name}
                  {reached ? (
                    <span className="w-chip w-chip-accent">
                      <Trophy size={12} aria-hidden="true" />{" "}
                      {t("{target} reached", { target: config.target ?? 0 })}
                    </span>
                  ) : null}
                </span>
                <button
                  type="button"
                  className="w-btn sb-step"
                  aria-label={t("Take {step} from {name}", { step: config.step, name: row.name })}
                  onClick={() => give(row, -config.step)}
                >
                  <Minus size={15} aria-hidden="true" />
                </button>
                <InlineEdit
                  className="sb-total w-num"
                  value={String(row.total)}
                  onCommit={(typed) => give(row, Number(typed) - row.total)}
                  accept={(typed) => /^-?\d+$/.test(typed)}
                  ariaLabel={t("Total of {name}", { name: row.name })}
                  maxLength={10}
                  required
                />
                <button
                  type="button"
                  className="w-btn sb-step"
                  aria-label={t("Give {step} to {name}", { step: config.step, name: row.name })}
                  onClick={() => give(row, config.step)}
                >
                  <Plus size={15} aria-hidden="true" />
                  {config.step > 1 ? config.step : null}
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {config.allowAdd ? (
        <form className="w-row" onSubmit={add}>
          <input
            className="w-input"
            value={draft}
            maxLength={60}
            placeholder={t("Add a player or team")}
            aria-label={t("Add a player or team")}
            onChange={(event) => setDraft(event.target.value)}
          />
          <button type="submit" className="w-btn" disabled={!draft.trim()}>
            <Plus size={15} aria-hidden="true" /> {t("Add")}
          </button>
        </form>
      ) : null}

      {confirming ? (
        <div className="w-row sb-foot" role="alertdialog" aria-label={t("Reset all points?")}>
          <span className="w-small w-grow">{t("Set everyone back to 0?")}</span>
          <button type="button" className="w-btn w-small" onClick={() => setConfirming(false)}>
            {t("Keep")}
          </button>
          <button
            type="button"
            className="w-btn w-small"
            onClick={() => {
              for (const [key] of entriesWithPrefix(data, "points:")) del(`points:${key}`);
              setConfirming(false);
            }}
          >
            {t("Reset points")}
          </button>
        </div>
      ) : rows.length > 0 ? (
        <div className="w-row sb-foot">
          <button
            type="button"
            className="w-btn w-btn-ghost w-small"
            aria-pressed={sorted}
            onClick={() => setSorted(!sorted)}
          >
            <ArrowDownWideNarrow size={13} aria-hidden="true" />
            {sorted ? t("Sorted by place") : t("Sort by place")}
          </button>
          {started ? (
            <button
              type="button"
              className="w-btn w-btn-ghost w-small"
              onClick={() => setConfirming(true)}
            >
              <RotateCcw size={13} aria-hidden="true" /> {t("Reset")}
            </button>
          ) : null}
          {config.allowAdd ? (
            <button
              type="button"
              className="w-btn w-btn-ghost w-small"
              aria-pressed={editing}
              onClick={() => setEditing(!editing)}
            >
              {editing ? (
                t("Done")
              ) : (
                <>
                  <Pencil size={13} aria-hidden="true" /> {t("Edit")}
                </>
              )}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
