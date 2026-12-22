import type { ToolState } from "@sofa/shared";
import type { SignupConfig } from "@sofa/widgets";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Avatar, asRecord, entriesWithPrefix, InlineEdit, newKeyId } from "./shared";
import type { WidgetProps } from "./types";
import "./common.css";
import "./signup.css";
import { t } from "../lib/i18n";

type Slot = { id: string; label: string; detail: string; capacity: number | null; at: number };
type Person = { id: string; name: string; color?: string; at: number };

const MAX_SLOTS = 100;
const MAX_CAPACITY = 500;

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function toCapacity(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 1
    ? Math.min(value, MAX_CAPACITY)
    : null;
}

/** What someone typed as a number of places; anything that is not one means no limit. */
function parseCapacity(value: string): number | null {
  return /^\d{1,6}$/.test(value.trim()) ? toCapacity(Number(value)) : null;
}

export function readSlots(config: SignupConfig, data: ToolState): Slot[] {
  const out: Slot[] = [];
  const seen = new Set<string>();
  for (const slot of config.slots ?? []) {
    seen.add(slot.id);
    if (data[`removed:${slot.id}`] === true) continue;
    const changed = asRecord(data[`slot:${slot.id}`]);
    const label = text(changed?.label, 120);
    // a stored slot replaces the config one as a whole, so clearing a field sticks
    const source = label ? changed : slot;
    out.push({
      id: slot.id,
      label: label || slot.label,
      detail: text(source?.detail, 200),
      capacity: toCapacity(source?.capacity),
      at: 0,
    });
  }
  const added: Slot[] = [];
  for (const [id, value] of entriesWithPrefix(data, "slot:")) {
    if (seen.has(id) || data[`removed:${id}`] === true) continue;
    const record = asRecord(value);
    const label = text(record?.label, 120);
    if (!record || !label) continue;
    added.push({
      id,
      label,
      detail: text(record.detail, 200),
      capacity: toCapacity(record.capacity),
      at: typeof record.createdAt === "number" ? record.createdAt : 0,
    });
  }
  added.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  return out.concat(added).slice(0, MAX_SLOTS);
}

/** Everyone on a slot, first come first served. */
export function readPeople(data: ToolState, slotId: string): Person[] {
  const out: Person[] = [];
  for (const [id, value] of entriesWithPrefix(data, `join:${slotId}:`)) {
    const record = asRecord(value);
    if (!record) continue;
    out.push({
      id,
      name: text(record.name, 60) || t("Someone"),
      color: typeof record.color === "string" ? record.color : undefined,
      at: typeof record.at === "number" ? record.at : 0,
    });
  }
  return out.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
}

export function Signup({ config, data, set, del, me, members }: WidgetProps<SignupConfig>) {
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState("");
  const [places, setPlaces] = useState("");

  const slots = readSlots(config, data);
  const mine = slots.filter((slot) => data[`join:${slot.id}:${me.id}`] !== undefined).length;
  const limit = config.maxPerMember ?? null;
  const atLimit = limit !== null && mine >= limit;

  function save(slot: Slot, patch: Partial<Pick<Slot, "label" | "detail" | "capacity">>) {
    const next = { ...slot, ...patch };
    set(`slot:${slot.id}`, {
      label: next.label.slice(0, 120),
      ...(next.detail ? { detail: next.detail.slice(0, 200) } : {}),
      ...(next.capacity !== null ? { capacity: next.capacity } : {}),
      createdAt: slot.at || Date.now(),
      by: me.id,
    });
  }

  function add(event: FormEvent) {
    event.preventDefault();
    const clean = label.trim().slice(0, 120);
    if (!clean || slots.length >= MAX_SLOTS) return;
    save(
      { id: newKeyId(), label: clean, detail: "", capacity: parseCapacity(places), at: Date.now() },
      {},
    );
    setLabel("");
    setPlaces("");
  }

  function renderSlot(slot: Slot) {
    const people = readPeople(data, slot.id).map((person) => {
      const here = members.find((member) => member.id === person.id);
      return here ? { ...person, name: here.name, color: here.color } : person;
    });
    const size = slot.capacity ?? people.length;
    const placed = people.slice(0, size);
    const waiting = people.slice(size);
    const joined = people.some((person) => person.id === me.id);
    const full = slot.capacity !== null && people.length >= slot.capacity;
    const names = (list: Person[]) =>
      list.map((person) => (
        <li key={person.id} className="su-person">
          <Avatar size={20} member={person} />
          <span>{person.id === me.id ? t("You") : person.name}</span>
        </li>
      ));

    return (
      <li key={slot.id} className={`su-slot${joined ? " is-mine" : ""}`}>
        <div className="su-main">
          <div className="su-label">{slot.label}</div>
          {slot.detail ? <div className="w-small w-muted">{slot.detail}</div> : null}
        </div>
        <span className="su-count w-small w-num">
          {slot.capacity === null
            ? placed.length
            : t("{length} of {capacity}", { length: placed.length, capacity: slot.capacity })}
        </span>
        <button
          type="button"
          className={`w-btn su-join${joined || full ? "" : " w-btn-primary"}`}
          disabled={!joined && atLimit}
          aria-label={
            joined
              ? t("Leave {label}", { label: slot.label })
              : full
                ? t("Join the waiting list for {label}", { label: slot.label })
                : t("Sign up for {label}", { label: slot.label })
          }
          onClick={() =>
            joined
              ? del(`join:${slot.id}:${me.id}`)
              : set(`join:${slot.id}:${me.id}`, {
                  name: me.name,
                  color: me.color,
                  at: Date.now(),
                })
          }
        >
          {joined ? t("Leave") : full ? t("Wait") : t("Sign up")}
        </button>
        {placed.length > 0 ? (
          <ul className="su-people" aria-label={t("Signed up for {label}", { label: slot.label })}>
            {names(placed)}
          </ul>
        ) : null}
        {waiting.length > 0 ? (
          <div className="su-waiting">
            <span className="w-small w-muted">{t("Waiting list")}</span>
            <ul
              className="su-people"
              aria-label={t("Waiting list for {label}", { label: slot.label })}
            >
              {names(waiting)}
            </ul>
          </div>
        ) : null}
      </li>
    );
  }

  return (
    <div className="w-root su-root">
      {slots.length === 0 ? (
        <div className="w-empty">
          {config.allowAdd
            ? t("Nothing to sign up for yet. Add the first one below.")
            : t("Empty.")}
        </div>
      ) : editing ? (
        <ul className="su-list">
          {slots.map((slot) => (
            <li key={slot.id} className="su-edit">
              <div className="su-main">
                <InlineEdit
                  value={slot.label}
                  onCommit={(next) => save(slot, { label: next })}
                  ariaLabel={t("Rename {label}", { label: slot.label })}
                  maxLength={120}
                  required
                />
                <InlineEdit
                  className="w-small"
                  value={slot.detail}
                  onCommit={(next) => save(slot, { detail: next })}
                  ariaLabel={t("Details of {label}", { label: slot.label })}
                  placeholder={t("Time, place")}
                  maxLength={200}
                />
              </div>
              <span className="su-places w-small w-muted">
                <InlineEdit
                  key={slot.capacity ?? "none"}
                  className="w-num"
                  value={slot.capacity === null ? "" : String(slot.capacity)}
                  onCommit={(next) => save(slot, { capacity: parseCapacity(next) })}
                  accept={(next) => next === "" || parseCapacity(next) !== null}
                  ariaLabel={t("Places for {label}", { label: slot.label })}
                  placeholder={t("No limit")}
                  maxLength={3}
                />
                {t("places")}
              </span>
              <button
                type="button"
                className="w-icon-btn"
                aria-label={t("Remove {label}", { label: slot.label })}
                onClick={() => set(`removed:${slot.id}`, true)}
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="su-list">{slots.map(renderSlot)}</ul>
      )}

      {config.allowAdd ? (
        <form className="w-row" onSubmit={add}>
          <input
            className="w-input"
            value={label}
            maxLength={120}
            placeholder={t("Add a shift, seat or role")}
            aria-label={t("Add something to sign up for")}
            onChange={(event) => setLabel(event.target.value)}
          />
          <input
            className="w-input su-new-places"
            value={places}
            inputMode="numeric"
            maxLength={3}
            placeholder={t("Places")}
            aria-label={t("Number of places, empty for no limit")}
            onChange={(event) => setPlaces(event.target.value.replace(/\D/g, ""))}
          />
          <button type="submit" className="w-btn" disabled={!label.trim()}>
            <Plus size={15} aria-hidden="true" /> {t("Add")}
          </button>
        </form>
      ) : null}

      <div className="w-row-between su-foot">
        <span className="w-small w-muted" aria-live="polite">
          {limit !== null
            ? t("You have {mine} of up to {limit}", { mine, limit })
            : mine === 0
              ? t("You have not signed up yet")
              : t("You signed up for {mine}", { mine })}
        </span>
        {config.allowAdd && slots.length > 0 ? (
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
    </div>
  );
}
