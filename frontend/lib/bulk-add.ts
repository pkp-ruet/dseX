/**
 * Many shares at once (2027-01-01): reads a pasted or typed list, one share a
 * line, into shares, numbers and prices. Pure; `BulkAdd` shows what was read
 * so the reader checks it before anything is saved.
 */
import { findShares, sureShare, type Findable } from "@/lib/find-share";

export interface BulkLine<S extends Findable = Findable> {
  /** The line as typed (the key of the reader's own pick). */
  text: string;
  /** The name or code part. */
  who: string;
  share: S | null;
  /** When `share` is null: what it could be. */
  maybe: S[];
  qty: number | null;
  /** null = not given (today's price is used). */
  price: number | null;
}

export const MAX_BULK = 100;

/** Bengali digits, taka signs and thousands commas out; "GP,100,295" into words. */
function words(line: string): string[] {
  let t = line
    .replace(/[\u09e6-\u09ef]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
    .replace(/৳|\btk\.?|\bbdt\b/gi, " ")
    .replace(/[|;:@\t]/g, " ")
    .replace(/,(?=\s|$)/g, " ")
    .trim();
  // No spaces left: the commas divide the parts. Else they sit inside numbers.
  t = /\s/.test(t) ? t.replace(/(\d),(?=\d)/g, "$1") : t.replace(/,/g, " ");
  return t.split(/\s+/).filter(Boolean);
}

const isNumber = (w: string) => /^\d+(\.\d+)?$/.test(w);

export function readLine<S extends Findable>(line: string, shares: readonly S[]): BulkLine<S> | null {
  const text = line.trim();
  if (!text) return null;
  const all = words(text);
  // A serial number before the name ("1. GP 100") is not a count.
  let start = 0;
  while (start < all.length && /^\d+[.)]?$/.test(all[start])) start += 1;
  const rest = all.slice(start);
  const firstNum = rest.findIndex(isNumber);
  const who = (firstNum < 0 ? rest : rest.slice(0, firstNum)).filter((w) => /[\p{L}\d]/u.test(w)).join(" ");
  const nums = firstNum < 0 ? [] : rest.slice(firstNum).filter(isNumber).map(Number);
  if (!who) return { text, who: text, share: null, maybe: [], qty: null, price: null };
  // A broker's line often holds the code and the name ("EBL Eastern Bank PLC").
  const lead = who.split(" ")[0].toUpperCase();
  const share = sureShare(who, shares) ?? shares.find((s) => s.code === lead) ?? null;
  const qty = nums[0];
  const price = nums[1];
  return {
    text,
    who,
    share,
    maybe: share ? [] : findShares(who, shares, 5),
    qty: qty != null && Number.isInteger(qty) && qty > 0 ? qty : null,
    price: price != null && price > 0 ? price : null,
  };
}

export function readBulk<S extends Findable>(text: string, shares: readonly S[]): BulkLine<S>[] {
  return text
    .split(/\r?\n/)
    .map((l) => readLine(l, shares))
    .filter((l): l is BulkLine<S> => l !== null)
    .slice(0, MAX_BULK);
}
