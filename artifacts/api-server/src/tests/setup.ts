import { vi } from "vitest";

vi.mock("@workspace/db", () => ({
  db: {},
  pool: { end: vi.fn() },
}));
