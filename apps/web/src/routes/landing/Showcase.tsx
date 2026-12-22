import type { Lang } from "@sofa/shared";
import { localizeContent, WIDGET_DEFS } from "@sofa/widgets";
import { useMemo, useState } from "react";
import { msg, t, useLanguage } from "../../lib/i18n";
import { useTheme } from "../../lib/theme";
import { ToolView } from "../../runtime";
import {
  addTool,
  DEMO_ME,
  DEMO_MEMBERS,
  htmlRecord,
  newDemoDoc,
  pickleHtml,
  setToolState,
  vote,
  widgetRecord,
} from "./demo";

type Entry = { id: string; label: string; prompt: string; blurb: string };

const PROMPTS: Record<string, string> = {
  poll: msg("A poll for Friday dinner with four places"),
  checklist: msg("What do we still need to sort out for the cabin?"),
  availability: msg("Which evening next week works for everyone?"),
  table: msg("Who brings which dish to the potluck"),
  expenses: msg("Split the trip costs between the four of us"),
  itinerary: msg("Three days in Lisbon, mornings and evenings"),
  bracket: msg("A bracket for the office table tennis cup"),
  seating: msg("Seat the guests for the anniversary dinner"),
  signup: msg("Shifts for the street party, two people at the grill"),
  scoreboard: msg("Keep score for quiz night, first to 20"),
};

const ENTRIES: Entry[] = [
  ...WIDGET_DEFS.map((def) => ({
    id: def.type,
    label: def.title,
    prompt: PROMPTS[def.type] ?? def.starter.title,
    blurb: def.description,
  })),
  {
    id: "custom",
    label: msg("Anything else"),
    prompt: msg("A tiny game where you catch a pickle, with a shared scoreboard"),
    blurb: msg(
      "When no built-in tool fits, the AI writes one. It runs in a sandbox with no network.",
    ),
  },
];

function buildDoc(id: string, lang: Lang) {
  const doc = newDemoDoc();
  if (id === "custom") {
    addTool(doc, htmlRecord("show", t("Catch the pickle"), pickleHtml()), {
      "score:demo-ada": { name: "Ada", n: 7 },
      "score:demo-deniz": { name: "Deniz", n: 4 },
    });
    return doc;
  }
  const def = WIDGET_DEFS.find((d) => d.type === id);
  addTool(doc, widgetRecord("show", id), localizeContent(def?.starter.initialState ?? {}, lang));
  if (id === "poll") {
    const [, ada, deniz] = DEMO_MEMBERS;
    if (ada) setToolState(doc, "show", `vote:${ada.id}`, vote(ada, ["meze"]));
    if (deniz) setToolState(doc, "show", `vote:${deniz.id}`, vote(deniz, ["pizza"]));
  }
  if (id === "signup") {
    DEMO_MEMBERS.slice(1).forEach(({ id: member, name, color }, at) => {
      setToolState(doc, "show", `join:grill:${member}`, { name, color, at });
    });
    const ada = DEMO_MEMBERS[1];
    if (ada) setToolState(doc, "show", `join:setup:${ada.id}`, { ...ada, at: 1 });
  }
  if (id === "scoreboard") {
    setToolState(doc, "show", "points:owls:demo-ada", 14);
    setToolState(doc, "show", "points:corner:demo-deniz", 17);
    setToolState(doc, "show", "points:guess:demo-mert", 9);
  }
  return doc;
}

/** Every built-in tool, live, with the request that would create it. */
export function Showcase() {
  const { theme } = useTheme();
  const { lang } = useLanguage();
  const [active, setActive] = useState(ENTRIES[0]?.id ?? "poll");
  const doc = useMemo(() => buildDoc(active, lang), [active, lang]);
  const entry = ENTRIES.find((e) => e.id === active) ?? ENTRIES[0];

  return (
    <div className="showcase">
      <div className="showcase-tabs" role="tablist" aria-label={t("Tools")}>
        {ENTRIES.map((e) => (
          <button
            key={e.id}
            type="button"
            role="tab"
            id={`tab-${e.id}`}
            aria-selected={e.id === active}
            aria-controls="showcase-panel"
            className="showcase-tab"
            onClick={() => setActive(e.id)}
          >
            {t(e.label)}
          </button>
        ))}
      </div>
      <div
        className="showcase-panel"
        id="showcase-panel"
        role="tabpanel"
        aria-labelledby={`tab-${active}`}
      >
        <div className="showcase-copy">
          <p className="showcase-ask">
            <span className="showcase-ask-label">{t("Ask")}</span>
            {entry ? t(entry.prompt) : null}
          </p>
          <p className="showcase-blurb">{entry ? t(entry.blurb) : null}</p>
          <p className="showcase-note">{t("This preview is live. Try it.")}</p>
        </div>
        <div className="showcase-tool" key={active}>
          <ToolView doc={doc} toolId="show" me={DEMO_ME} members={DEMO_MEMBERS} theme={theme} />
        </div>
      </div>
    </div>
  );
}
