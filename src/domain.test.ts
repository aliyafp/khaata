import { describe, expect, it } from "vitest";
import {
  commitTransaction,
  emptyState,
  makeDemo,
  money,
  recordReturn,
  rupeesToPaise,
  summary,
  type Product,
} from "./domain";

const product: Product = {
  id: "p1",
  name: "Shirt",
  category: "Shirts",
  collection: "",
  description: "",
  size: "M",
  colour: "Blue",
  qty: 1,
  cost: 10000,
  price: 20000,
  threshold: 2,
  archived: false,
  updatedAt: new Date(0).toISOString(),
};

describe("Khaata transaction rules", () => {
  it("uses integer paise and formats Indian rupees", () => {
    expect(rupeesToPaise(12.5)).toBe(1250);
    expect(money(15000000)).toContain("1,50,000");
  });
  it("adds a purchase and rounds weighted average cost to paise", () => {
    const state = { ...emptyState, products: [product] };
    const next = commitTransaction(
      state,
      "purchase",
      [{ productId: "p1", qty: 2, unitPrice: 15000 }],
      "purchase-1",
    );
    expect(next.products[0].qty).toBe(3);
    expect(next.products[0].cost).toBe(13333);
    expect(next.transactions[0].total).toBe(30000);
  });
  it("captures sale-time cost and derives gross profit", () => {
    const state = { ...emptyState, products: [product] };
    const next = commitTransaction(
      state,
      "sale",
      [{ productId: "p1", qty: 1, unitPrice: 25000 }],
      "sale-1",
    );
    expect(next.products[0].qty).toBe(0);
    expect(next.transactions[0].lines[0].unitCost).toBe(10000);
    expect(
      summary(next, new Date(0), new Date(Date.now() + 60000)).grossProfit,
    ).toBe(15000);
  });
  it("rejects a sale that exceeds available stock without changing state", () => {
    const state = { ...emptyState, products: [product] };
    expect(() =>
      commitTransaction(
        state,
        "sale",
        [{ productId: "p1", qty: 2, unitPrice: 20000 }],
        "sale-bad",
      ),
    ).toThrow(/Only 1/);
    expect(state.products[0].qty).toBe(1);
    expect(state.transactions).toHaveLength(0);
  });
  it("does not record an idempotent transaction twice", () => {
    const state = { ...emptyState, products: [product] };
    const first = commitTransaction(
      state,
      "sale",
      [{ productId: "p1", qty: 1, unitPrice: 20000 }],
      "same-key",
    );
    const second = commitTransaction(
      first,
      "sale",
      [{ productId: "p1", qty: 1, unitPrice: 20000 }],
      "same-key",
    );
    expect(second).toBe(first);
    expect(second.transactions).toHaveLength(1);
  });
  it("keeps the sample financial example consistent", () => {
    const report = summary(
      makeDemo(),
      new Date(0),
      new Date(Date.now() + 60000),
    );
    expect(report.purchaseSpend).toBe(2575000);
    expect(report.revenue).toBe(170000);
    expect(report.cogs).toBe(120000);
    expect(report.grossProfit).toBe(50000);
  });
  it("records a return against its sale and restores stock only when requested", () => {
    const returned = recordReturn(
      makeDemo(),
      "demo-sale",
      "demo-trouser",
      1,
      60000,
      true,
      "return-1",
    );
    const report = summary(returned, new Date(0), new Date(Date.now() + 60000));
    expect(returned.products.find((p) => p.id === "demo-trouser")?.qty).toBe(
      14,
    );
    expect(report.revenue).toBe(110000);
    expect(report.cogs).toBe(75000);
    expect(report.grossProfit).toBe(35000);
    expect(report.itemsSold).toBe(2);
  });
});
