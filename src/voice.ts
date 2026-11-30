import { money, rupeesToPaise, summary, type State } from "./domain";
export type VoiceResult =
  | { kind: "navigate"; path: string; message: string }
  | { kind: "answer"; message: string }
  | {
      kind: "draft";
      type: "purchase" | "sale";
      productId: string;
      qty: number;
      unitPrice: number;
      message: string;
    }
  | { kind: "unknown"; message: string };
const paths: [RegExp, string, string][] = [
  [/dashboard|home|overview/i, "/", "Opening your dashboard."],
  [/inventory|stock|products/i, "/inventory", "Opening inventory."],
  [/purchase/i, "/purchases", "Opening purchases."],
  [/sales?|sell/i, "/sales", "Opening sales."],
  [/transactions?|history/i, "/transactions", "Opening transaction history."],
  [/reports?|analytics/i, "/reports", "Opening reports."],
  [/settings?/i, "/settings", "Opening settings."],
];
const words: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  a: 1,
  an: 1,
};
function num(s: string) {
  return Number(s) || words[s.toLowerCase()] || 0;
}
export function interpret(text: string, state: State): VoiceResult {
  const q = text.trim().toLowerCase();
  if (!q)
    return {
      kind: "unknown",
      message: "I didn’t catch that. Try again or type a request.",
    };
  const low = state.products.filter((p) => !p.archived && p.qty <= p.threshold);
  if (/low.stock|out.of.stock/i.test(q)) {
    const items = /out.of.stock/i.test(q)
      ? state.products.filter((p) => !p.archived && p.qty === 0)
      : low;
    return {
      kind: "answer",
      message: items.length
        ? `There ${items.length === 1 ? "is" : "are"} ${items.length} product${items.length === 1 ? "" : "s"} ${/out.of.stock/i.test(q) ? "out of stock" : "at or below the low-stock level"}: ${items.map((p) => `${p.name} (${p.qty})`).join(", ")}.`
        : `No products are ${/out.of.stock/i.test(q) ? "out of stock" : "currently low on stock"}.`,
    };
  }
  if (/stock value|value of.*stock/i.test(q)) {
    const value = state.products
      .filter((p) => !p.archived)
      .reduce((n, p) => n + p.qty * p.cost, 0);
    return {
      kind: "answer",
      message: `The recorded buying cost of your current stock is ${money(value)}.`,
    };
  }
  if (/gross profit/i.test(q)) {
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    const result = summary(state, from, new Date());
    return {
      kind: "answer",
      message: `Today’s gross profit is ${money(result.grossProfit)}. That is recorded sales less the recorded cost of products sold.`,
    };
  }
  if (/spend|spent|purchase expenditure/i.test(q) && /month/i.test(q)) {
    const from = new Date();
    from.setDate(1);
    from.setHours(0, 0, 0, 0);
    const spent = state.transactions
      .filter((t) => t.type === "purchase" && new Date(t.createdAt) >= from)
      .reduce((n, t) => n + t.total, 0);
    return {
      kind: "answer",
      message: `Recorded stock purchases this month total ${money(spent)}.`,
    };
  }
  if (/best.sell|sold the most|top.sell/i.test(q)) {
    const totals = state.transactions
      .filter((t) => t.type === "sale")
      .flatMap((t) => t.lines)
      .reduce<Record<string, { name: string; qty: number }>>((a, l) => {
        a[l.productId] ??= { name: l.productName, qty: 0 };
        a[l.productId].qty += l.qty;
        return a;
      }, {});
    const top = Object.values(totals).sort((a, b) => b.qty - a.qty)[0];
    return {
      kind: "answer",
      message: top
        ? `${top.name} has sold the most so far, with ${top.qty} units sold.`
        : "There are no recorded sales yet.",
    };
  }
  const stockMatch = q.match(
    /(?:how many|quantity of|stock of|do we have|how much).{0,40}/,
  );
  const active = state.products.filter((p) => !p.archived);
  const named = active
    .filter((p) => q.includes(p.name.toLowerCase()))
    .sort((a, b) => b.name.length - a.name.length);
  const category = active.filter(
    (p) => p.category && q.includes(p.category.toLowerCase()),
  );
  const variant = category.filter(
    (p) => p.colour && q.includes(p.colour.toLowerCase()),
  );
  const matches = named.length ? named : variant.length ? variant : category;
  const candidate = matches[0];
  if (
    matches.length &&
    (stockMatch || /left|remaining|available|in stock/i.test(q))
  ) {
    const total = matches.reduce((n, p) => n + p.qty, 0);
    const itemNames =
      matches.length > 1
        ? `: ${matches.map((p) => `${p.colour || p.size || p.name} ${p.qty}`).join(", ")}`
        : "";
    return {
      kind: "answer",
      message: `${matches.length > 1 ? `There are ${total} units across ${matches.length} matching items` : `${candidate.name}: ${total} ${total === 1 ? "unit" : "units"} available`}${itemNames}${matches.length === 1 && candidate.size ? `, size ${candidate.size}` : ""}${matches.length === 1 && candidate.colour ? `, ${candidate.colour}` : ""}.`,
    };
  }
  if (/sales today|sold today|sell today|revenue today/i.test(q)) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const sales = state.transactions.filter(
      (t) => t.type === "sale" && new Date(t.createdAt) >= today,
    );
    return {
      kind: "answer",
      message: `Today’s recorded sales are ${money(sales.reduce((n, t) => n + t.total, 0))} across ${sales.length} transaction${sales.length === 1 ? "" : "s"}.`,
    };
  }
  const type = /\b(sold|sale|sell)\b/i.test(q)
    ? "sale"
    : /\b(bought|purchase|purchased|add stock|add)\b/i.test(q)
      ? "purchase"
      : null;
  if (type && matches.length > 1)
    return {
      kind: "unknown",
      message:
        "I found more than one matching item. Please choose its exact name, size or colour in the form before saving.",
    };
  if (type && candidate) {
    const qtyMatch = q.match(
      /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|a|an)\b/,
    );
    const priceMatch = q.match(
      /(?:for|at|costs?|each)\s*(?:₹|rs\.?\s*)?(\d{2,6})/,
    );
    const qty = num(qtyMatch?.[1] || "");
    const unitPrice = priceMatch
      ? Number(priceMatch[1])
      : candidate[type === "sale" ? "price" : "cost"];
    if (!qty)
      return {
        kind: "unknown",
        message:
          "Please say the quantity, for example “sell two trousers for 600 each”.",
      };
    if (type === "sale" && qty > candidate.qty)
      return {
        kind: "unknown",
        message: `Only ${candidate.qty} ${candidate.name} in stock, so I can’t prepare that sale.`,
      };
    const pricePaise = rupeesToPaise(unitPrice);
    return {
      kind: "draft",
      type,
      productId: candidate.id,
      qty,
      unitPrice: pricePaise,
      message: `Review ${type}: ${qty} × ${candidate.name} at ${money(pricePaise)} each (${money(qty * pricePaise)}). Confirm on screen to save.`,
    };
  }
  for (const [re, path, message] of paths)
    if (
      re.test(q) &&
      /open|show|go|take|back|dashboard|inventory|purchase|sales|report|setting|transaction/i.test(
        q,
      )
    )
      return { kind: "navigate", path, message };
  return {
    kind: "unknown",
    message:
      "I can open a section, check stock, show low-stock items or prepare a sale or purchase. Try “how many trousers are left?”",
  };
}

export function speak(message: string, enabled: boolean, language = "en-IN") {
  if (enabled && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = language;
    window.speechSynthesis.speak(utterance);
  }
}
