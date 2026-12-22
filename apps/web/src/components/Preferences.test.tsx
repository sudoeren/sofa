import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import { resetLanguageForTests } from "../lib/i18n";
import { resetThemeForTests } from "../lib/theme";
import { Preferences } from "./Preferences";

afterEach(() => {
  localStorage.clear();
  resetLanguageForTests();
  resetThemeForTests();
});

it("follows the system until a theme or a language is picked", async () => {
  const user = userEvent.setup();
  render(<Preferences />);
  const theme = screen.getByRole<HTMLSelectElement>("combobox", { name: "Theme" });
  const language = screen.getByRole<HTMLSelectElement>("combobox", { name: "Language" });
  expect([theme.value, language.value]).toEqual(["system", "system"]);

  await user.selectOptions(theme, "dark");
  expect(document.documentElement.getAttribute("data-theme")).toBe("dark");

  await user.selectOptions(language, "Türkçe");
  expect(screen.getByRole("combobox", { name: "Dil" })).toBe(language);
  expect(document.documentElement.lang).toBe("tr");
  await user.selectOptions(language, "Sistem");
  expect(screen.getByRole("combobox", { name: "Language" })).toBe(language);
});
