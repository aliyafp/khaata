export type LedgerKind = "purchase" | "sale";
export type LedgerItem = {
  name: string;
  quantity: number;
  unitPrice: number;
  category: string;
};

const numberWords: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  ek: 1, do: 2, teen: 3, chaar: 4, char: 4, paanch: 5, panch: 5,
  chhe: 6, saat: 7, aath: 8, nau: 9, das: 10,
  ondhu: 1, eradu: 2, mooru: 3, naalku: 4, aidu: 5,
  aaru: 6, elu: 7, entu: 8, ombattu: 9, hattu: 10,
  एक: 1, दो: 2, तीन: 3, चार: 4, पाँच: 5, पांच: 5, छह: 6, सात: 7, आठ: 8, नौ: 9, दस: 10,
  ಒಂದು: 1, ಎರಡು: 2, ಮೂರು: 3, ನಾಲ್ಕು: 4, ಐದು: 5, ಆರು: 6, ಏಳು: 7, ಎಂಟು: 8, ಒಂಬತ್ತು: 9, ಹತ್ತು: 10,
  पचास: 50, सौ: 100, ಐವತ್ತು: 50, ನೂರು: 100,
};

const amount = (raw: string) => {
  const n = Number(raw.replaceAll(",", ""));
  if (Number.isFinite(n)) return n;
  return numberWords[raw.toLocaleLowerCase()] ?? 0;
};

export function guessCategory(name: string, businessType: string = "general") {
  const n = name.toLocaleLowerCase();
  if (businessType === "clothing") {
    if (/saree|sari|साड़ी|ಸೀರೆ/.test(n)) return "Sarees";
    if (/kurta|kurti|dupatta|ethnic|ಕುರ್ತಾ|ದುಪಟ್ಟಾ/.test(n)) return "Ethnic wear";
    if (/shirt|t.shirt|top|blouse|ಸೀರೆ|ಶರ್ಟ್/.test(n)) return "Tops & shirts";
    if (/trouser|pant|jeans|shorts|ಜೀನ್ಸ್|ಪ್ಯಾಂಟ್/.test(n)) return "Bottoms";
    if (/fabric|cloth|ಬಟ್ಟೆ/.test(n)) return "Fabrics";
    return "Clothing · General";
  }
  if (businessType === "footwear") {
    if (/sandal|ಸ್ಯಾಂಡಲ್/.test(n)) return "Sandals";
    if (/slipper|flip.flop|ಚಪ್ಪಲಿ/.test(n)) return "Slippers";
    if (/boot|ಬೂಟ್/.test(n)) return "Boots";
    if (/heel|ಹೀಲ್ಸ್/.test(n)) return "Heels";
    if (/shoe|sneaker|trainer|ಶೂ/.test(n)) return "Shoes";
    return "Footwear · General";
  }
  if (businessType === "kirana") {
    if (/milk|curd|yogurt|paneer|ಹಾಲು|ಮೊಸರು|दूध|दही|पनीर/.test(n)) return "Dairy";
    if (/fruit|vegetable|sabzi|phal|tomato|potato|onion|ತರಕಾರಿ|ಹಣ್ಣು|ಚावल|चावल|दाल/.test(n)) return "Fresh produce";
    if (/rice|dal|atta|flour|sugar|oil|spice|ಅಕ್ಕಿ|ಬೇಳೆ|ಮಸಾಲೆ|आटा|तेल|चीनी/.test(n)) return "Staples & grains";
    if (/soap|detergent|clean|ಸಾಬೂನು|साबुन/.test(n)) return "Household";
    if (/shampoo|toothpaste|sanitary|ಸೌಂದರ್ಯ|शैम्पू/.test(n)) return "Personal care";
    if (/biscuit|snack|chips|chocolate|ಬಿಸ್ಕತ್ತು|ಬಿಸ್ಕತ್ತು|ನಮ್ಕೀನ್/.test(n)) return "Snacks";
    if (/juice|water|drink|beverage|ಜ್ಯೂಸ್|ಪಾನೀಯ/.test(n)) return "Beverages";
    return "Kirana · General";
  }
  if (/चावल|दाल|आटा|तेल|चीनी|सब्जी|सब्ज़ी|फल/.test(n)) return "Groceries";
  if (/दूध|दही|पनीर/.test(n)) return "Dairy";
  if (/कपड़ा|कपड़े|साड़ी/.test(n)) return "Clothing";
  if (/साबुन|सफ़ाई|सफाई/.test(n)) return "Household";
  if (/fruit|vegetable|sabzi|phal|aaloo|aloo|tamatar|pyaaz|ಮಾವು|ಸೊಪ್ಪು|ಹಣ್ಣು|ತರಕಾರಿ|ಅಕ್ಕಿ|rice|dal|atta|sugar|oil|ಮಸಾಲೆ|ಬೇಳೆ/.test(n)) return "Groceries";
  if (/milk|dairy|curd|yogurt|paneer|cheese|butter|ದूಧ|ಹಾಲು|ಮೊಸರು/.test(n)) return "Dairy";
  if (/shirt|trouser|dress|saree|cloth|fabric|kurta|dupatta|ಕपड़े|ಬಟ್ಟೆ|ಸೀರೆ/.test(n)) return "Clothing";
  if (/soap|clean|detergent|brush|bucket|ಬ್ರಷ್|ಸಾಬೂನು/.test(n)) return "Household";
  if (/pen|pencil|paper|book|notebook|stationery|ಪೆನ್|ಪುಸ್ತಕ/.test(n)) return "Stationery";
  return "General";
}

function cleanItemName(name: string) {
  return name
    .replace(/\b(?:kg|kgs|kilo|kilos|gram|grams|g|litre|liter|litres|liters|ml|piece|pieces|pcs|packet|packets|dozen|किलो|किलोग्राम|ग्राम|लीटर|पीस|नग|ಕೆಜಿ|ಕಿಲೋ|ಗ್ರಾಂ|ಲೀಟರ್|ಪೀಸ್)\b/gi, " ")
    .replace(/\b(?:rupees?|rs\.?|each|per|total|only)\b/gi, " ")
    .replace(/[₹,;.!?]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** A small offline parser: spoken words are kept locally and parsed into reviewable rows. */
export function parseLedgerSpeech(utterance: string): { kind: LedgerKind; items: LedgerItem[] } {
  const text = utterance.trim();
  const kind: LedgerKind = /\b(sold|sale|sell|बेचा|बेची|बेचे|बेच|ಮಾರಿದ|ಮಾರಿದೆ|ಮಾರಾಟ)\b/i.test(text) ? "sale" : "purchase";
  const segments = text
    .replace(/^(?:please\s+)?(?:i\s+)?(?:have\s+)?(?:bought|buy|purchased|purchase|added|add|sold|sell|sale|खरीदा|खरीदे|खरीदी|बेचा|बेची|खरीद|ಮಾರಿದ|ಖರೀದಿಸಿದ|ಖರೀದಿ|ಸೇರಿಸಿ)\b[\s:,-]*/i, "")
    .split(/[,;\n]+|\s+and\s+|\s+और\s+|\s+ಮತ್ತು\s+/i)
    .map((part) => part.trim())
    .filter(Boolean);
  const rows: LedgerItem[] = [];
  for (const segment of segments) {
    const normalized = segment
      .replace(/\b(?:bought|buy|purchased|purchase|added|add|sold|sell|sale|of|rupees?|rs\.?|मैंने|मैं|खरीदा|खरीदे|खरीदी|खरीद|बेचा|बेचे|बेची|बेच|रुपये|रुपया|रुपए|में|का|की|के|नग|ನಾನು|ಖರೀದಿಸಿದ|ಖರೀದಿಸಿದೆ|ಖರೀದಿ|ಮಾರಿದ|ಮಾರಿದೆ|ರೂಪಾಯಿ|ರೂಪಾಯಿಗೆ|ನಲ್ಲಿ)\b/gi, " ")
      .replace(/[₹]/g, " ")
      .trim();
    const qtyFirst = normalized.match(/^(\d[\d,]*(?:\.\d+)?|[\p{L}\p{M}]+)\s*(?:kg|kgs|kilo|kilos|gram|grams|g|litre|liter|litres|liters|ml|pieces?|pcs|packets?|dozen)?\s*(?:of\s*)?([\p{L}\p{M}][\p{L}\p{M} '&’-]*?)(?:\s+(?:(?:at|for|@)\s*)?₹?\s*(\d[\d,]*(?:\.\d+)?))?(?:\s*(?:each|per\s+(?:kg|piece|unit)))?$/iu);
    const trailing = normalized.match(/^([\p{L}\p{M}][\p{L}\p{M} '&’-]*?)\s+(\d[\d,]*(?:\.\d+)?)\s*(?:at|for|@)\s*₹?\s*(\d[\d,]*(?:\.\d+)?)(?:\s*(?:each|per\s+(?:kg|piece|unit)))?$/iu);
    const match = qtyFirst ?? trailing;
    if (!match) continue;
    const q = qtyFirst ? amount(match[1]) : amount(match[2]);
    const name = cleanItemName(qtyFirst ? match[2] : match[1]);
    const price = Number((qtyFirst ? match[3] : match[3])?.replaceAll(",", "") ?? 0);
    if (!q || !name) continue;
    const existing = rows.find((row) => row.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    if (existing) existing.quantity += q;
    else rows.push({ name, quantity: q, unitPrice: price, category: guessCategory(name) });
  }
  return { kind, items: rows };
}
