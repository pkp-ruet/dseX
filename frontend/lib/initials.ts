const SKIP_WORDS = /^(ltd|limited|plc|the|of|and|bangladesh|company|co)$/i;

/** Two letters for a company's initials tile: "Square Pharmaceuticals PLC." → "SP". */
export function initialsOf(name: string | null | undefined, code: string): string {
  const words = (name ?? "")
    .replace(/[^A-Za-z ]/g, " ")
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 1 && !SKIP_WORDS.test(w));
  const two = words.slice(0, 2).map((w) => w[0]).join("");
  return (two.length === 2 ? two : (words[0] ?? code).slice(0, 2)).toUpperCase();
}
