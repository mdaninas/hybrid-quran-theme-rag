import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import App from "./App";
import { PROFILE_KEY } from "./constants";
import { HISTORY_KEY } from "./history";

vi.mock("./components/Layout", () => ({ default: ({ firstQuestion, profile, onLogout }) => <div>{profile.name}<p>{firstQuestion}</p><button onClick={onLogout}>Keluar</button></div> }));

it("rejects corrupt profile and removes legacy credential cache", () => {
  localStorage.setItem(PROFILE_KEY, '{"name": 3, "mode": "local"}');
  sessionStorage.setItem("quranrag-neo4j-config", '{"password":"old-secret"}');
  render(<App />);
  expect(screen.getByRole("heading", { name: "Mulai menjelajah" })).toBeTruthy();
  expect(sessionStorage.getItem("quranrag-neo4j-config")).toBeNull();
  expect(screen.queryByLabelText(/Kata sandi/)).toBeNull();
});

it("supports guest entry and logout without requesting credentials", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Masuk sebagai tamu" }));
  expect(screen.getByText("Tamu")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Keluar" }));
  expect(sessionStorage.getItem(PROFILE_KEY)).toBeNull();
});

it("enters as a guest with the question asked on the landing page", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Bersyukur" }));
  fireEvent.click(screen.getByRole("button", { name: "Tanyakan" }));
  expect(screen.getByText("Tamu")).toBeTruthy();
  expect(screen.getByText("Apa kata Al-Qur'an tentang bersyukur?")).toBeTruthy();
});

it("does not enter with an empty question", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Tanyakan" }));
  expect(screen.getByRole("heading", { name: "Mulai menjelajah" })).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Pertanyaan Anda" }));
});

it("deletes saved history on logout", () => {
  localStorage.setItem(PROFILE_KEY, JSON.stringify({ name: "Dani", mode: "local" }));
  localStorage.setItem(HISTORY_KEY, "[]");
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Keluar" }));
  expect(localStorage.getItem(HISTORY_KEY)).toBeNull();
});
