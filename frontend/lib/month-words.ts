const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "December 2026" from "2026-12" (Bengali: `bnMonth` in lib/bn.ts). */
export function monthEn(key: string): string {
  const [y, m] = key.split("-");
  return `${MONTHS[Number(m) - 1] ?? ""} ${y}`;
}
