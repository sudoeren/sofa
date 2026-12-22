import type { JsonValue, MemberInfo, ToolState } from "@sofa/shared";
import { getWidgetDef, type ScoreboardConfig, type WidgetDef } from "@sofa/widgets";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { readRows, Scoreboard } from "./Scoreboard";

const me: MemberInfo = { id: "u1", name: "Ada", color: "#aa3355" };
const def = getWidgetDef("scoreboard") as WidgetDef<ScoreboardConfig>;
let state: ToolState = {};

function Harness({ config, initial = {} }: { config: unknown; initial?: ToolState }) {
  const [data, setData] = useState<ToolState>(initial);
  state = data;
  return (
    <Scoreboard
      config={def.configSchema.parse(config)}
      data={data}
      me={me}
      members={[me]}
      set={(key: string, value: JsonValue) => setData((d) => ({ ...d, [key]: value }))}
      del={(key: string) =>
        setData((d) => {
          const next = { ...d };
          delete next[key];
          return next;
        })
      }
    />
  );
}

const two = {
  entries: [
    { id: "a", name: "Owls" },
    { id: "b", name: "Bats" },
  ],
};
const total = (name: string) =>
  (screen.getByLabelText(`Total of ${name}`) as HTMLInputElement).value;

afterEach(cleanup);

describe("Scoreboard", () => {
  it("adds this member's points to what others gave", async () => {
    const user = userEvent.setup();
    render(<Harness config={{ ...two, step: 5 }} initial={{ "points:a:u2": 10 }} />);
    await user.click(screen.getByRole("button", { name: "Give 5 to Owls" }));
    await user.click(screen.getByRole("button", { name: "Take 5 from Bats" }));
    expect(state).toEqual({ "points:a:u2": 10, "points:a:u1": 5, "points:b:u1": -5 });
    expect(total("Owls")).toBe("15");
    expect(total("Bats")).toBe("-5");
    await user.click(screen.getByRole("button", { name: "Give 5 to Bats" }));
    expect("points:b:u1" in state).toBe(false);
  });

  it("takes a typed total and refuses text", async () => {
    const user = userEvent.setup();
    render(<Harness config={two} initial={{ "points:a:u2": 10 }} />);
    const field = screen.getByLabelText("Total of Owls");
    await user.clear(field);
    await user.type(field, "7{Enter}");
    expect(state["points:a:u1"]).toBe(-3);
    expect(total("Owls")).toBe("7");
    await user.clear(field);
    await user.type(field, "lots{Enter}");
    expect(state["points:a:u1"]).toBe(-3);
    expect(total("Owls")).toBe("7");
  });

  it("ranks with ties, both ways round, and ignores bad values", () => {
    const data: ToolState = {
      "points:a:u1": 3,
      "points:b:u1": 3,
      "points:c:u1": 1,
      "points:c:u2": "9",
      "entry:c": { name: "Cats", createdAt: 1 },
      "entry:d": { name: "" },
    };
    const ranks = (config: unknown) =>
      readRows(def.configSchema.parse(config), data).map((row) => [row.name, row.rank]);
    expect(ranks(two)).toEqual([
      ["Owls", 1],
      ["Bats", 1],
      ["Cats", 3],
    ]);
    expect(ranks({ ...two, lowestWins: true })).toEqual([
      ["Owls", 2],
      ["Bats", 2],
      ["Cats", 1],
    ]);
  });

  it("sorts on request, marks the target and resets after a confirmation", async () => {
    const user = userEvent.setup();
    render(
      <Harness
        config={{ ...two, target: 4 }}
        initial={{ "points:b:u2": 4, "points:a:u1": 1, "entry:a": { name: "Night owls" } }}
      />,
    );
    const order = () =>
      screen.getAllByLabelText(/^Total of/).map((el) => el.getAttribute("aria-label"));
    expect(order()).toEqual(["Total of Night owls", "Total of Bats"]);
    await user.click(screen.getByRole("button", { name: "Sort by place" }));
    expect(order()).toEqual(["Total of Bats", "Total of Night owls"]);
    expect(screen.getByText("4 reached")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Reset" }));
    await user.click(screen.getByRole("button", { name: "Reset points" }));
    expect(state).toEqual({ "entry:a": { name: "Night owls" } });
  });

  it("adds, renames and removes entries", async () => {
    const user = userEvent.setup();
    render(<Harness config={{}} />);
    await user.type(screen.getByLabelText("Add a player or team"), "Foxes{Enter}");
    await user.click(screen.getByRole("button", { name: "Edit" }));
    const name = screen.getByLabelText("Rename Foxes");
    await user.clear(name);
    await user.type(name, "Red foxes{Enter}");
    expect(Object.values(state)[0]).toMatchObject({ name: "Red foxes" });
    await user.click(screen.getByRole("button", { name: "Remove Red foxes" }));
    expect(screen.getByText(/No players yet/)).toBeTruthy();
  });
});
