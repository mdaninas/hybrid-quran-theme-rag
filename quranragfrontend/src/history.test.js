import { expect, it, vi } from "vitest";
import { HISTORY_KEY, groupByDay, historyStorage, readHistory, saveHistory } from "./history";

const talk = (id, updatedAt) => ({ id, updatedAt, messages: [{ id: `${id}-1`, role: "user", text: id }] });

it("reads back saved conversations and drops damaged ones", () => {
  saveHistory([talk("a", 1), talk("b", 2)], "sessionStorage");
  expect(readHistory("sessionStorage").map((c) => c.id)).toEqual(["b", "a"]);
  sessionStorage.setItem(HISTORY_KEY, JSON.stringify([null, { id: 3 }, talk("c", 1), { id: "d", updatedAt: 1, messages: "bad" }]));
  expect(readHistory("sessionStorage").map((c) => c.id)).toEqual(["c"]);
});

it("drops the oldest conversations when storage is full", () => {
  const original = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function set(key, value) {
    if (value.length > 160) throw new Error("full");
    original.call(this, key, value);
  });
  expect(saveHistory([talk("old", 1), talk("mid", 2), talk("new", 3)], "sessionStorage")).toBe(true);
  expect(readHistory("sessionStorage")[0].id).toBe("new");
  expect(readHistory("sessionStorage").map((c) => c.id)).not.toContain("old");
});

it("groups by calendar day", () => {
  const now = new Date(2026, 11, 28, 9);
  const groups = groupByDay([talk("x", new Date(2026, 11, 28, 1).getTime()), talk("y", new Date(2026, 11, 27, 23).getTime()), talk("z", new Date(2026, 10, 1).getTime())], now);
  expect(groups.map(([name, items]) => [name, items[0].id])).toEqual([["Hari ini", "x"], ["Kemarin", "y"], ["Sebelumnya", "z"]]);
});

it("keeps guest history in the tab", () => { expect(historyStorage()).toBe("sessionStorage"); });
