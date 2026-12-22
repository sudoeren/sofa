import type { JsonValue, MemberInfo, ToolState } from "@sofa/shared";
import { getWidgetDef, type SignupConfig, type WidgetDef } from "@sofa/widgets";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { Signup } from "./Signup";

const me: MemberInfo = { id: "u1", name: "Ada", color: "#aa3355" };
const bob: MemberInfo = { id: "u2", name: "Bob", color: "#3355aa" };
const def = getWidgetDef("signup") as WidgetDef<SignupConfig>;
let state: ToolState = {};

function Harness({ config, initial = {} }: { config: unknown; initial?: ToolState }) {
  const [data, setData] = useState<ToolState>(initial);
  state = data;
  return (
    <Signup
      config={def.configSchema.parse(config)}
      data={data}
      me={me}
      members={[me, bob]}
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

const names = (label: string) =>
  within(screen.getByRole("list", { name: label }))
    .getAllByRole("listitem")
    .map((item) => item.querySelector("span:last-child")?.textContent);

afterEach(cleanup);

describe("Signup", () => {
  it("signs up and leaves", async () => {
    const user = userEvent.setup();
    render(<Harness config={def.starter.config} />);
    await user.click(screen.getByRole("button", { name: "Sign up for Grill" }));
    expect(state["join:grill:u1"]).toMatchObject({ name: "Ada" });
    expect(screen.getByText("1 of 2")).toBeTruthy();
    expect(screen.getByText("You signed up for 1")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Leave Grill" }));
    expect(state).toEqual({});
  });

  it("puts people over the capacity on a waiting list and moves them up", async () => {
    const user = userEvent.setup();
    render(
      <Harness
        config={{ slots: [{ id: "car", label: "Car", capacity: 1 }] }}
        initial={{ "join:car:u9": { name: "Zoe", at: 5 }, "join:car:u2": { name: "Old", at: 9 } }}
      />,
    );
    expect(names("Signed up for Car")).toEqual(["Zoe"]);
    expect(names("Waiting list for Car")).toEqual(["Bob"]);
    await user.click(screen.getByRole("button", { name: "Join the waiting list for Car" }));
    expect(names("Waiting list for Car")).toEqual(["Bob", "You"]);
    expect(screen.getByText("1 of 1")).toBeTruthy();
  });

  it("holds members to maxPerMember but lets them leave", async () => {
    const user = userEvent.setup();
    render(
      <Harness
        config={{
          slots: [
            { id: "a", label: "A" },
            { id: "b", label: "B" },
          ],
          maxPerMember: 1,
        }}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Sign up for A" }));
    const other = screen.getByRole("button", { name: "Sign up for B" }) as HTMLButtonElement;
    expect(other.disabled).toBe(true);
    await user.click(screen.getByRole("button", { name: "Leave A" }));
    expect(other.disabled).toBe(false);
  });

  it("adds, changes and removes slots", async () => {
    const user = userEvent.setup();
    render(<Harness config={{ slots: [{ id: "a", label: "A", detail: "Noon", capacity: 2 }] }} />);
    await user.type(screen.getByLabelText("Add something to sign up for"), "Music");
    await user.type(screen.getByLabelText(/Number of places/), "3x{Enter}");
    const added = Object.entries(state).find(([key]) => key.startsWith("slot:"));
    expect(added?.[1]).toMatchObject({ label: "Music", capacity: 3 });

    await user.click(screen.getByRole("button", { name: "Edit" }));
    const places = screen.getByLabelText("Places for A");
    await user.clear(places);
    await user.tab();
    expect(state["slot:a"]).toMatchObject({ label: "A", detail: "Noon" });
    expect(state["slot:a"]).not.toHaveProperty("capacity");
    await user.click(screen.getByRole("button", { name: "Remove Music" }));
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByText("Music")).toBeNull();
  });

  it("ignores malformed state", () => {
    render(
      <Harness
        config={{ slots: [{ id: "a", label: "A" }] }}
        initial={{ "join:a:x": 3, "slot:z": { label: 4 }, "slot:a": null, "join:gone:u1": {} }}
      />,
    );
    expect(screen.getByRole("button", { name: "Sign up for A" })).toBeTruthy();
    expect(screen.getByText("You have not signed up yet")).toBeTruthy();
  });
});
