import { expect, it } from "vitest";
import { ayahEnd, toStandardArabic } from "./arabic";

it("maps font-specific marks to standard Unicode and keeps other text", () => {
  expect(toStandardArabic("\u0647\u064F\u062F\u0657\u0649")).toBe("\u0647\u064F\u062F\u08F0\u0649");
  expect(toStandardArabic("\u065E\u0656\u0652")).toBe("\u08F1\u08F2\u06DF");
  expect(toStandardArabic("\u0628\u0650\u0633\u06E1\u0645\u0650")).toBe("\u0628\u0650\u0633\u06E1\u0645\u0650");
  expect(toStandardArabic(undefined)).toBe("");
});

it("writes the ayah number in Arabic-Indic digits", () => {
  expect(ayahEnd("2:153")).toBe("\u06DD\u0661\u0665\u0663");
});
