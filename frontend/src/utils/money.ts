import { currencyFormatter } from "./intl";

// Amounts are integers in minor units (cents) everywhere; these helpers are the only place that turns them into text
// and back.

// Our own symbols for the common currencies: the phone's JS engine (Hermes) has partial Intl data and prints
// "UAH 1,500" where a browser prints "₴1,500". Anything not listed falls back to whatever Intl gives.
const SYMBOLS: Record<string, string> = {
  USD: "$", EUR: "€", GBP: "£", UAH: "₴", PLN: "zł", JPY: "¥", CNY: "¥", CHF: "Fr", CZK: "Kč", TRY: "₺",
  KZT: "₸", INR: "₹", KRW: "₩", ILS: "₪", GEL: "₾", AZN: "₼", HUF: "Ft", RON: "lei", SEK: "kr", NOK: "kr",
  DKK: "kr", CAD: "C$", AUD: "A$", NZD: "NZ$", BRL: "R$", MXN: "Mex$", THB: "฿", VND: "₫", PHP: "₱", NGN: "₦",
};

// "₴1,250", or "₴12.50" when there are cents.
export const formatMoney = (minor: number, currency: string, lang: string) => {
  const digits = minor % 100 ? 2 : 0;
  let parts: Intl.NumberFormatPart[];
  try {
    parts = currencyFormatter(lang, currency, digits).formatToParts(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(digits)} ${currency}`;
  }
  const symbol = SYMBOLS[currency];
  // Intl printed the code ("UAH 1,500") instead of a symbol: the space it adds after a code isn't wanted after "₴".
  const replacedCode = Boolean(symbol) && parts.some((part) => part.type === "currency" && part.value === currency);
  return parts
    .map((part, index) => {
      if (part.type === "currency") return symbol ?? part.value;
      if (replacedCode && part.type === "literal" && /^\s+$/.test(part.value) && symbol.length === 1) {
        const nextToCurrency = parts[index - 1]?.type === "currency" || parts[index + 1]?.type === "currency";
        if (nextToCurrency) return "";
      }
      return part.value;
    })
    .join("");
};

export const currencySymbol = (currency: string) => SYMBOLS[currency] ?? currency;

// Text typed by the user -> a number; either decimal separator is accepted. Null when it isn't a plain number.
export const parseDecimal = (text: string, digits: number): number | null => {
  const normalized = text.replace(/\s/g, "").replace(",", ".");
  const pattern = digits > 0 ? new RegExp(`^(\\d+\\.?\\d{0,${digits}}|\\.\\d{1,${digits}})$`) : /^\d+$/;
  if (!pattern.test(normalized)) return null;
  return parseFloat(normalized);
};

// Minor units -> text for an input field; whole amounts lose ".00".
export const amountToInput = (minor: number) => (minor / 100).toFixed(2).replace(/\.00$/, "");
