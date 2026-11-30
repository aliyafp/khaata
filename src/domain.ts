export type Product = {
  id: string;
  name: string;
  category: string;
  collection: string;
  description: string;
  size: string;
  colour: string;
  qty: number;
  cost: number;
  price: number;
  threshold: number;
  archived: boolean;
  updatedAt: string;
};
export type Line = {
  productId: string;
  productName: string;
  size: string;
  colour: string;
  qty: number;
  unitPrice: number;
  unitCost: number;
  total: number;
};
export type Tx = {
  id: string;
  type: "purchase" | "sale" | "adjustment" | "return";
  status: "completed";
  createdAt: string;
  total: number;
  lines: Line[];
  note?: string;
  referenceId?: string;
  restock?: boolean;
  idempotencyKey: string;
};
export type BusinessType = "kirana" | "clothing" | "footwear" | "general" | "";
export type Settings = {
  storeName: string;
  businessType: BusinessType;
  currency: string;
  language: string;
  voice: boolean;
};
export type State = {
  products: Product[];
  transactions: Tx[];
  settings: Settings;
  sampleData: boolean;
};
export type TxDraftLine = { productId: string; qty: number; unitPrice: number };
export const now = () => new Date().toISOString();
export const makeId = () => crypto.randomUUID();
// All monetary values in persisted state are integer paise. This keeps arithmetic exact.
export const rupeesToPaise = (rupees: number) => Math.round(rupees * 100);
export const money = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
export const dateLabel = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
export const emptyState: State = {
  products: [],
  transactions: [],
  settings: {
    storeName: "My shop",
    businessType: "",
    currency: "INR",
    language: "en-IN",
    voice: true,
  },
  sampleData: false,
};

export function makeDemo(businessType?: BusinessType): State {
  const type: BusinessType = businessType || "clothing";
  const at = now();
  const catalogue: Record<string, Array<{ id: string; name: string; category: string; collection: string; description: string; size: string; colour: string; cost: number; price: number; threshold: number; bought: number; sold: number }>> = {
    clothing: [
      { id: "demo-suit", name: "Everyday suit", category: "Suits", collection: "Festive 2026", description: "Classic two-piece suit", size: "M", colour: "Navy", cost: 80000, price: 145000, threshold: 4, bought: 20, sold: 0 },
      { id: "demo-trouser", name: "Cotton trousers", category: "Trousers", collection: "Everyday", description: "Straight-fit cotton", size: "32", colour: "Blue", cost: 45000, price: 60000, threshold: 5, bought: 15, sold: 2 },
      { id: "demo-top", name: "Printed top", category: "Tops", collection: "Summer 2026", description: "Light printed cotton", size: "M", colour: "Coral", cost: 30000, price: 50000, threshold: 4, bought: 10, sold: 1 },
    ],
    kirana: [
      { id: "demo-rice", name: "Basmati rice", category: "Staples & grains", collection: "India Gate", description: "Premium 5 kg bag", size: "5 kg", colour: "", cost: 55000, price: 75000, threshold: 5, bought: 30, sold: 2 },
      { id: "demo-oil", name: "Sunflower oil", category: "Staples & grains", collection: "Fortune", description: "1 litre pouch", size: "1 L", colour: "", cost: 11000, price: 14500, threshold: 4, bought: 20, sold: 0 },
      { id: "demo-milk", name: "Fresh milk", category: "Dairy", collection: "Local dairy", description: "Full cream", size: "1 L", colour: "", cost: 5000, price: 6500, threshold: 3, bought: 15, sold: 1 },
    ],
    footwear: [
      { id: "demo-sneaker", name: "Everyday sneakers", category: "Shoes", collection: "Street", description: "Casual lace-up", size: "UK 8", colour: "White", cost: 75000, price: 129000, threshold: 4, bought: 20, sold: 2 },
      { id: "demo-sandal", name: "Leather sandals", category: "Sandals", collection: "Classic", description: "Comfort sole", size: "UK 7", colour: "Tan", cost: 42000, price: 75000, threshold: 3, bought: 15, sold: 1 },
      { id: "demo-slipper", name: "Daily slippers", category: "Slippers", collection: "Everyday", description: "Lightweight pair", size: "UK 9", colour: "Blue", cost: 18000, price: 32000, threshold: 5, bought: 12, sold: 0 },
    ],
    general: [
      { id: "demo-notebook", name: "Ruled notebook", category: "Stationery", collection: "Classmate", description: "Long notebook", size: "200 pages", colour: "Blue", cost: 2500, price: 4000, threshold: 8, bought: 30, sold: 2 },
      { id: "demo-bottle", name: "Water bottle", category: "Household", collection: "Milton", description: "Reusable bottle", size: "1 L", colour: "Red", cost: 18000, price: 28000, threshold: 4, bought: 15, sold: 1 },
      { id: "demo-pen", name: "Blue ball pen", category: "Stationery", collection: "Cello", description: "Smooth writing", size: "1 piece", colour: "Blue", cost: 800, price: 1500, threshold: 10, bought: 40, sold: 0 },
    ],
  };
  const rows = catalogue[type] ?? catalogue.general;
  const products: Product[] = rows.map((p) => ({
    id: p.id, name: p.name, category: p.category, collection: p.collection,
    description: p.description, size: p.size, colour: p.colour,
    qty: p.bought - p.sold, cost: p.cost, price: p.price,
    threshold: p.threshold, archived: false, updatedAt: at,
  }));
  const purchaseLines: Line[] = rows.map((p) => ({
    productId: p.id, productName: p.name, size: p.size, colour: p.colour,
    qty: p.bought, unitPrice: p.cost, unitCost: p.cost, total: p.cost * p.bought,
  }));
  const saleLines: Line[] = rows.filter((p) => p.sold > 0).map((p) => ({
    productId: p.id, productName: p.name, size: p.size, colour: p.colour,
    qty: p.sold, unitPrice: p.price, unitCost: p.cost, total: p.price * p.sold,
  }));
  const purchase: Tx = {
    id: "demo-purchase", type: "purchase", status: "completed", createdAt: at,
    total: purchaseLines.reduce((n, l) => n + l.total, 0), lines: purchaseLines,
    idempotencyKey: "demo-purchase", note: "Sample opening stock",
  };
  const sale: Tx = {
    id: "demo-sale", type: "sale", status: "completed", createdAt: at,
    total: saleLines.reduce((n, l) => n + l.total, 0), lines: saleLines,
    idempotencyKey: "demo-sale", note: "Sample sale",
  };
  const storeNames: Record<string, string> = {
    clothing: "Rani’s Clothing Store",
    kirana: "Sharma Kirana Store",
    footwear: "Step By Step Footwear",
    general: "Neighbourhood Shop",
  };
  return {
    products,
    transactions: [sale, purchase],
    settings: { ...emptyState.settings, storeName: storeNames[type] || storeNames.general, businessType: type },
    sampleData: true,
  };
}
export function summary(
  state: State,
  from = new Date(new Date().setHours(0, 0, 0, 0)),
  to = new Date(),
) {
  const txs = state.transactions.filter((t) => {
    const d = new Date(t.createdAt);
    return d >= from && d <= to;
  });
  const sales = txs.filter((t) => t.type === "sale"),
    purchases = txs.filter((t) => t.type === "purchase");
  const returns = txs.filter((t) => t.type === "return"),
    revenue =
      sales.reduce((n, t) => n + t.total, 0) -
      returns.reduce((n, t) => n + t.total, 0),
    cogs =
      sales.reduce(
        (n, t) => n + t.lines.reduce((a, l) => a + l.qty * l.unitCost, 0),
        0,
      ) -
      returns
        .filter((t) => t.restock)
        .reduce(
          (n, t) => n + t.lines.reduce((a, l) => a + l.qty * l.unitCost, 0),
          0,
        );
  const itemsReturned = returns.reduce(
    (n, t) => n + t.lines.reduce((a, l) => a + l.qty, 0),
    0,
  );
  return {
    revenue,
    cogs,
    grossProfit: revenue - cogs,
    purchaseSpend: purchases.reduce((n, t) => n + t.total, 0),
    transactions: txs.length,
    itemsSold:
      sales.reduce((n, t) => n + t.lines.reduce((a, l) => a + l.qty, 0), 0) -
      itemsReturned,
  };
}

export function commitTransaction(
  state: State,
  kind: "purchase" | "sale",
  draft: TxDraftLine[],
  idempotencyKey: string = makeId(),
): State {
  if (state.transactions.some((t) => t.idempotencyKey === idempotencyKey))
    return state;
  if (!draft.length) throw new Error("Add at least one item first.");
  const products = state.products.map((p) => ({ ...p })),
    lines: Line[] = [];
  for (const row of draft) {
    const p = products.find((x) => x.id === row.productId && !x.archived);
    if (!p) throw new Error("A selected product is no longer available.");
    if (
      !Number.isInteger(row.qty) ||
      row.qty <= 0 ||
      !Number.isFinite(row.unitPrice) ||
      row.unitPrice < 0
    )
      throw new Error("Enter a valid quantity and price.");
    if (kind === "sale" && row.qty > p.qty)
      throw new Error(`Only ${p.qty} ${p.name} in stock.`);
    const before = p.qty,
      priorCost = p.cost,
      total = row.qty * row.unitPrice;
    const unitCost = kind === "purchase" ? row.unitPrice : p.cost;
    if (kind === "purchase") {
      p.cost = Math.round(
        (before * priorCost + row.qty * row.unitPrice) / (before + row.qty),
      );
      p.qty += row.qty;
    } else p.qty -= row.qty;
    p.updatedAt = now();
    lines.push({
      productId: p.id,
      productName: p.name,
      size: p.size,
      colour: p.colour,
      qty: row.qty,
      unitPrice: row.unitPrice,
      unitCost,
      total,
    });
  }
  const tx: Tx = {
    id: makeId(),
    type: kind,
    status: "completed",
    createdAt: now(),
    total: lines.reduce((n, l) => n + l.total, 0),
    lines,
    idempotencyKey,
  };
  return {
    ...state,
    products,
    transactions: [tx, ...state.transactions],
    sampleData: false,
  };
}

export function adjustStock(
  state: State,
  productId: string,
  delta: number,
  note: string,
): State {
  const product = state.products.find((p) => p.id === productId && !p.archived);
  if (!product) throw new Error("Product not found.");
  if (!Number.isInteger(delta) || delta === 0)
    throw new Error("Enter a whole-number adjustment other than zero.");
  if (product.qty + delta < 0)
    throw new Error("This adjustment would take stock below zero.");
  const lines: Line[] = [
    {
      productId,
      productName: product.name,
      size: product.size,
      colour: product.colour,
      qty: Math.abs(delta),
      unitPrice: product.cost,
      unitCost: product.cost,
      total: Math.abs(delta) * product.cost,
    },
  ];
  const tx: Tx = {
    id: makeId(),
    type: "adjustment",
    status: "completed",
    createdAt: now(),
    total: 0,
    lines,
    note,
    idempotencyKey: makeId(),
  };
  return {
    ...state,
    products: state.products.map((p) =>
      p.id === productId ? { ...p, qty: p.qty + delta, updatedAt: now() } : p,
    ),
    transactions: [tx, ...state.transactions],
    sampleData: false,
  };
}

export function recordReturn(
  state: State,
  saleId: string,
  productId: string,
  qty: number,
  refundPerUnit: number,
  restock: boolean,
  idempotencyKey: string = makeId(),
): State {
  if (state.transactions.some((t) => t.idempotencyKey === idempotencyKey))
    return state;
  const sale = state.transactions.find(
    (t) => t.id === saleId && t.type === "sale",
  );
  if (!sale) throw new Error("Choose a recorded sale first.");
  const sold = sale.lines.find((line) => line.productId === productId);
  if (!sold) throw new Error("That item is not part of the selected sale.");
  if (!Number.isInteger(qty) || qty <= 0 || refundPerUnit < 0)
    throw new Error("Enter a valid returned quantity and refund amount.");
  const already = state.transactions
    .filter((t) => t.type === "return" && t.referenceId === saleId)
    .flatMap((t) => t.lines)
    .filter((l) => l.productId === productId)
    .reduce((n, l) => n + l.qty, 0);
  if (qty + already > sold.qty)
    throw new Error(
      `Only ${sold.qty - already} of this item remain available to return from that sale.`,
    );
  const product = state.products.find((p) => p.id === productId);
  if (!product)
    throw new Error("The product linked to this sale is not available.");
  const tx: Tx = {
    id: makeId(),
    type: "return",
    status: "completed",
    createdAt: now(),
    total: qty * refundPerUnit,
    referenceId: saleId,
    restock,
    note: `Return from sale ${saleId}`,
    idempotencyKey,
    lines: [
      { ...sold, qty, unitPrice: refundPerUnit, total: qty * refundPerUnit },
    ],
  };
  const products = restock
    ? state.products.map((p) =>
        p.id === productId
          ? {
              ...p,
              qty: p.qty + qty,
              cost: Math.round(
                (p.qty * p.cost + qty * sold.unitCost) / (p.qty + qty),
              ),
              updatedAt: now(),
            }
          : p,
      )
    : state.products;
  return {
    ...state,
    products,
    transactions: [tx, ...state.transactions],
    sampleData: false,
  };
}
