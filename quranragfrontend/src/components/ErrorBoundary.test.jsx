import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import ErrorBoundary from "./ErrorBoundary";

it("replaces a crashed view with a message and a reload button", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const Broken = () => { throw new Error("rusak"); };
  render(<ErrorBoundary message="Halaman belum berhasil ditampilkan."><Broken /></ErrorBoundary>);
  expect(screen.getByRole("alert").textContent).toContain("Halaman belum berhasil ditampilkan.");
  expect(screen.getByRole("button", { name: "Muat ulang halaman" })).toBeTruthy();
});
