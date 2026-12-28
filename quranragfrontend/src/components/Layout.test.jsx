import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { readHistory } from "../history";
import Layout from "./Layout";

class FakeSocket {
  static OPEN = 1;
  static last = null;
  readyState = 0;
  send = vi.fn();
  constructor() { FakeSocket.last = this; }
  close() { this.readyState = 3; this.onclose?.(); }
}

function setup({ width = 1440, firstQuestion } = {}) {
  vi.stubGlobal("matchMedia", (query) => ({ matches: width <= Number(query.match(/max-width: (\d+)/)?.[1] || 0), addEventListener() {}, removeEventListener() {} }));
  const view = render(<Layout firstQuestion={firstQuestion} onLogout={vi.fn()} profile={{ name: "Tamu", mode: "guest" }} />);
  act(() => { FakeSocket.last.readyState = 1; FakeSocket.last.onopen(); });
  return view;
}

function answer(text = "Jawaban uji.", ref = "2:153", theme = "ALLAH MENOLONG ORANG SABAR") {
  const { request_id: id } = JSON.parse(FakeSocket.last.send.mock.lastCall[0]);
  const step = (agent, payload) => FakeSocket.last.onmessage({ data: JSON.stringify({ type: "step", agent, request_id: id, payload }) });
  act(() => step("STEP4", { sources: [ref, "3:200"].map((r) => ({ id_surah_ayat: r, surah: "Uji", ayat_indonesia: `Teks ${r}` })),
    graphs: [{ path: `AKHLAK > ${theme}`, nodes: [{ id: `verse:${ref}`, label: ref, group: "verse", verseId: ref }], edges: [] }] }));
  act(() => step("STEP5", { jawaban_final: `${text} [QS. 3:200](verse:3:200)` }));
}

function ask(text) {
  fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Kirim pertanyaan" }));
}

const history = () => screen.getByRole("navigation", { name: "Riwayat pertanyaan" });

beforeEach(() => vi.stubGlobal("WebSocket", FakeSocket));

it("sends the landing page question once and shows its sources", () => {
  setup({ firstQuestion: "Sabar" });
  expect(JSON.parse(FakeSocket.last.send.mock.lastCall[0]).pertanyaan).toBe("Sabar");
  answer();
  expect(FakeSocket.last.send).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("heading", { name: "QS. Uji 2:153" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Ayat berikutnya" }));
  expect(screen.getByRole("heading", { name: "QS. Uji 3:200" })).toBeTruthy();
});

it("keeps each question in history and reopens it with its own sources", () => {
  setup();
  ask("Pertama"); answer("Jawaban pertama.", "2:153");
  fireEvent.click(screen.getByRole("button", { name: "Pertanyaan baru" }));
  expect(screen.queryByText(/Jawaban pertama/)).toBeNull();
  ask("Kedua"); answer("Jawaban kedua.", "94:6");
  expect(readHistory("sessionStorage")).toHaveLength(2);
  fireEvent.click(within(history()).getByRole("button", { name: "Pertama" }));
  expect(screen.getByText(/Jawaban pertama/)).toBeTruthy();
  expect(screen.queryByText(/Jawaban kedua/)).toBeNull();
  expect(screen.getByRole("heading", { name: "QS. Uji 2:153" })).toBeTruthy();
  // Only reading an old conversation must not reorder history.
  expect(readHistory("sessionStorage")[0].messages[0].text).toBe("Kedua");
});

it("restores the open conversation after a reload", () => {
  const view = setup();
  ask("Pertama"); answer("Jawaban pertama.");
  view.unmount();
  setup();
  expect(screen.getByText(/Jawaban pertama/)).toBeTruthy();
});

it("deletes a conversation and can undo it", () => {
  setup();
  ask("Pertama"); answer("Jawaban pertama.");
  fireEvent.click(screen.getByRole("button", { name: "Hapus Pertama" }));
  expect(screen.queryByText(/Jawaban pertama/)).toBeNull();
  expect(readHistory("sessionStorage")).toHaveLength(0);
  fireEvent.click(screen.getByRole("button", { name: "Urungkan" }));
  fireEvent.click(within(history()).getByRole("button", { name: "Pertama" }));
  expect(screen.getByText(/Jawaban pertama/)).toBeTruthy();
});

it("offers the themes behind an answer as the next question", () => {
  setup({ firstQuestion: "Sabar" });
  answer();
  fireEvent.click(screen.getByRole("button", { name: "Allah menolong orang sabar" }));
  expect(JSON.parse(FakeSocket.last.send.mock.lastCall[0]).pertanyaan).toBe("Ayat tentang Allah menolong orang sabar");
});

it("opens a cited verse in a sheet on phones and returns focus when closed", () => {
  setup({ width: 390, firstQuestion: "Sabar" });
  answer();
  expect(screen.queryByRole("dialog")).toBeNull();
  const citation = screen.getByRole("button", { name: "QS. 3:200" });
  citation.focus();
  fireEvent.click(citation);
  expect(within(screen.getByRole("dialog", { name: "Sumber jawaban" })).getByText("Teks 3:200")).toBeTruthy();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(citation);
});
