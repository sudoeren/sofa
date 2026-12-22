import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it } from "vitest";
import { forgetSpace, loadRecentSpaces, rememberSpace } from "../../lib/storage";
import { RecentSpaces } from "./RecentSpaces";

const id = (n: number) => String(n).repeat(21);
beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

it("keeps the latest six, newest first, one entry per space", () => {
  for (let n = 1; n <= 7; n++) rememberSpace(id(n), `Space ${n}`, n);
  rememberSpace(id(3), "Renamed", 9);
  expect(loadRecentSpaces().map((space) => space.title)).toEqual([
    "Renamed",
    "Space 7",
    "Space 6",
    "Space 5",
    "Space 4",
    "Space 2",
  ]);
  forgetSpace(id(3));
  expect(loadRecentSpaces()).toHaveLength(5);
});

it("ignores damaged storage", () => {
  window.localStorage.setItem("sofa:recent", '{"a":1}');
  expect(loadRecentSpaces()).toEqual([]);
  window.localStorage.setItem("sofa:recent", `[null, 3, {"id":"../x","title":"t","openedAt":1}]`);
  expect(loadRecentSpaces()).toEqual([]);
});

it("links to the spaces and removes one from the list", async () => {
  const user = userEvent.setup();
  rememberSpace(id(1), "Trip");
  render(
    <MemoryRouter>
      <RecentSpaces />
    </MemoryRouter>,
  );
  expect(screen.getByRole("link", { name: /Trip/ }).getAttribute("href")).toBe(`/s/${id(1)}`);
  await user.click(screen.getByRole("button", { name: "Remove Trip from this list" }));
  expect(screen.queryByText("Your recent spaces")).toBeNull();
});
