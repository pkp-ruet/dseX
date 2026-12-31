/**
 * THE share finder (2027-01-01): the site search, the portfolio's add sheets
 * and the watchlist all match what a reader types here. It knows codes, names,
 * nicknames ("ibbl"), Bengali spellings ("গ্রামীণফোন"), and near spellings
 * ("grameen phone", "beximko").
 *
 * Bengali and near spellings are matched by sound: both sides are cut down to
 * their consonants in one small alphabet, so no list of 390 Bengali names has
 * to be kept. Only tried when nothing matches as typed.
 */
export interface Findable {
  code: string;
  name: string | null;
}

/** Names people use that neither the code nor the DSE name holds. */
const NICKNAMES: Record<string, string[]> = {
  "AMCL(PRAN)": ["pran", "প্রাণ", "প্রান"],
  ACI: ["এসিআই"],
  BATBC: ["bat", "বিএটিবিসি", "বিএটি"],
  BSC: ["বিএসসি"],
  BXPHARMA: ["beximco pharma", "bexipharma", "বেক্সিমকো ফার্মা"],
  CITYBANK: ["cbl"],
  DBH: ["ডিবিএইচ"],
  DUTCHBANGL: ["dbbl", "ডিবিবিএল"],
  EBL: ["ইবিএল"],
  FIRSTSBANK: ["fsibl"],
  GP: ["জিপি"],
  ICB: ["আইসিবি"],
  IDLC: ["আইডিএলসি"],
  IFIC: ["আইএফআইসি"],
  ISLAMIBANK: ["ibbl", "আইবিবিএল"],
  IPDC: ["আইপিডিসি"],
  LHB: ["lafarge", "lafarge holcim", "holcim"],
  MERCANBANK: ["mbl"],
  MJLBD: ["mobil", "মবিল"],
  MTB: ["mtbl", "এমটিবি"],
  NBL: ["এনবিএল"],
  POWERGRID: ["pgcb", "পিজিসিবি"],
  SHAHJABANK: ["sjibl"],
  SOUTHEASTB: ["sebl"],
  SQURPHARMA: ["square pharma", "sqph", "স্কয়ার ফার্মা"],
  TRUSTBANK: ["tbl"],
  UCB: ["ucbl", "ইউসিবি"],
  UNILEVERCL: ["horlicks", "হরলিক্স"],
};

const NICK = new Map<string, string>();
for (const [code, names] of Object.entries(NICKNAMES)) for (const n of names) NICK.set(clean(n), code);

const BN = /[\u0980-\u09ff]/;

/** One form for typing differences: case, zero-width joiners, spacing, "&". */
function clean(s: string): string {
  return s
    .normalize("NFC")
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .toLowerCase()
    .replace(/[.,:;'’"()&/_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Company-form words that say nothing about which company it is. */
const FILLER = new Set(["ltd", "limited", "plc", "co", "company", "the", "লিমিটেড", "পিএলসি", "কোম্পানি"]);

const BN_SOUND: Record<string, string> = {
  ক: "k", খ: "k", চ: "k", ছ: "k", গ: "j", ঘ: "j", জ: "j", ঝ: "j", য: "j",
  ঙ: "n", "ং": "n", ঞ: "n", ণ: "n", ন: "n", ট: "t", ঠ: "t", ত: "t", থ: "t", "ৎ": "t",
  ড: "d", ঢ: "d", দ: "d", ধ: "d", র: "r", প: "p", ফ: "f", ব: "b", ভ: "b", ম: "m", ল: "l",
  শ: "s", ষ: "s", স: "s",
};

/** A word as its consonants: "grameenphone" and "গ্রামীণফোন" are both "jrmnfn". */
export function sound(word: string): string {
  let out: string;
  if (BN.test(word)) {
    out = word
      .replace(/\u0999\u09cd\u0997/g, "ঙ") // ঙ্গ is one sound, like "ng"
      .replace(/\u09cd\u09af/g, "") // ্য only colours the vowel
      .replace(/[\u09a1\u09a2]\u09bc|[\u09dc\u09dd]/g, "র") // ড় ঢ়
      .replace(/\u09af\u09bc|\u09df/g, ""); // য়
    out = [...out].map((c) => BN_SOUND[c] ?? "").join("");
  } else {
    out = word
      .replace(/[^a-z]/g, "")
      .replace(/ph/g, "f")
      .replace(/tch|ch|ck/g, "k")
      .replace(/ng/g, "n")
      .replace(/c(?=[eiy])/g, "s")
      .replace(/[cq]/g, "k")
      .replace(/x/g, "ks")
      .replace(/[gz]/g, "j")
      .replace(/v/g, "b")
      .replace(/[aeiouyhw]/g, "");
  }
  return out.replace(/(.)\1+/g, "$1");
}

function sounds(text: string): string[] {
  return clean(text)
    .split(" ")
    .filter((w) => w && !FILLER.has(w))
    .map(sound)
    .filter(Boolean);
}

/** How close by sound: 0 the whole name or code, 1 / 2 the name starts with it
 *  (whole words / part of one), 3 / 4 it is further in; null = no. */
function soundsLike(q: string[], company: Findable): number | null {
  const name = sounds(company.name ?? "");
  const code = sound(company.code.toLowerCase());
  const joined = q.join("");
  if (joined === code || joined === name.join("")) return 0;
  const whole = q.every((w) => name.includes(w));
  // "grameen phone" for "Grameenphone": the words run together.
  const at = name.findIndex((_, i) => name.slice(i).join("").startsWith(joined));
  if (at < 0 && !q.every((w) => name.some((n) => n.startsWith(w)))) return code.startsWith(joined) ? 4 : null;
  const first = at === 0 || !!name[0]?.startsWith(q[0]);
  return (first ? 1 : 3) + (whole ? 0 : 1);
}

const bare = (cleaned: string) => cleaned.split(" ").filter((w) => !FILLER.has(w)).join(" ");

/** Ranks up to here (and SOUND itself) name one company; the rest only match. */
const EXACT = 2;
const SOUND = 10;

function ranked<S extends Findable>(query: string, shares: readonly S[]): { s: S; r: number }[] {
  const raw = query.trim().toLowerCase();
  const q = clean(query);
  if (!q) return [];
  const words = q.split(" ");
  const nick = NICK.get(q);
  const hits: { s: S; r: number }[] = [];
  for (const s of shares) {
    const code = s.code.toLowerCase();
    const name = clean(s.name ?? "");
    const parts = name.split(" ");
    let r: number;
    if (code === raw) r = 0;
    else if (nick === s.code) r = 1;
    else if (bare(q) !== "" && bare(name) === bare(q)) r = EXACT;
    else if (code.startsWith(raw)) r = 3;
    else if (name.startsWith(q)) r = 4;
    else if (q.length >= 2 && words.every((w) => parts.some((p) => p.startsWith(w)))) r = 5;
    else if (q.length >= 2 && code.includes(raw)) r = 6;
    else if (q.length >= 3 && name.includes(q)) r = 7;
    else continue;
    hits.push({ s, r });
  }
  if (hits.length === 0) {
    const qs = sounds(q);
    // Two consonants say little in English spelling ("at", "one"), more in Bengali.
    if (qs.join("").length >= (BN.test(q) ? 2 : 3)) {
      for (const s of shares) {
        const near = soundsLike(qs, s);
        if (near != null) hits.push({ s, r: SOUND + near });
      }
    }
  }
  // Array.sort is stable: equal matches keep the given order.
  return hits.sort((a, b) => a.r - b.r);
}

/** Shares matching `query`, best first. */
export function findShares<S extends Findable>(query: string, shares: readonly S[], limit = 10): S[] {
  return ranked(query, shares).slice(0, limit).map((h) => h.s);
}

/** The one share a text surely means (its code, nickname or whole name, or the
 *  only match), else null: the reader picks. */
export function sureShare<S extends Findable>(query: string, shares: readonly S[]): S | null {
  const [top, second] = ranked(query, shares);
  if (!top) return null;
  const named = top.r <= EXACT || top.r === SOUND;
  return !second || (named && second.r > top.r) ? top.s : null;
}
