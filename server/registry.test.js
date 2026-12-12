import { describe, it, expect } from "vitest";
import { checksum } from "./registry.js";

describe("registry checksum", () => {
  it("uses canonical key ordering", () => {
    expect(checksum({ b: 2, a: 1 })).toBe(checksum({ a: 1, b: 2 }));
  });
});
