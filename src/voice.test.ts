import { describe, expect, it } from "vitest";
import { makeDemo } from "./domain";
import { interpret } from "./voice";

describe("voice command interpretation", () => {
  const state = makeDemo();

  it("routes a navigation command to the real section", () => {
    expect(interpret("Open inventory", state)).toMatchObject({
      kind: "navigate",
      path: "/inventory",
    });
  });

  it("answers stock questions from saved inventory", () => {
    expect(interpret("How many trousers are left?", state)).toMatchObject({
      kind: "answer",
      message: expect.stringContaining("13 units available"),
    });
  });

  it("prepares a sale draft for review without changing stock", () => {
    const result = interpret("I sold two trousers for 600 each", state);
    expect(result).toMatchObject({
      kind: "draft",
      type: "sale",
      productId: "demo-trouser",
      qty: 2,
      unitPrice: 60000,
    });
    expect(state.products.find((p) => p.id === "demo-trouser")?.qty).toBe(13);
    expect(state.transactions).toHaveLength(2);
  });

  it("refuses to prepare a sale beyond available stock", () => {
    expect(interpret("I sold 99 trousers for 600 each", state)).toMatchObject({
      kind: "unknown",
      message: expect.stringContaining("Only 13"),
    });
  });
});
