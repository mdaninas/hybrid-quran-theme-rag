import { expect, it } from "vitest";
import { themeLabel, themePath, themeSentence } from "./labels";

it("shows capitalised theme names in title case and leaves surah names alone", () => {
  expect(themeLabel("ORANG MU'MIN")).toBe("Orang Mu'min");
  expect(themeLabel("Al-A'raf")).toBe("Al-A'raf");
  expect(themeLabel("2:153")).toBe("2:153");
  expect(themeLabel(undefined)).toBe("");
});

it("formats a theme path", () => {
  expect(themePath("AKHLAK > SABAR")).toBe("Akhlak › Sabar");
});

it("writes themes as sentences", () => {
  expect(themeSentence("RASULULLAH SAW DIPERINTAHKAN UNTUK BERSABAR")).toBe("Rasulullah SAW diperintahkan untuk bersabar");
  expect(themeSentence("PAHALA DARI ALLAH")).toBe("Pahala dari Allah");
});
