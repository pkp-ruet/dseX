import PageHeader from "@/components/ui/PageHeader";
import { T } from "@/components/i18n/T";
import { dayShort } from "@/components/dividend-calendar/dates";
import { IconCheck, IconCrown } from "@/components/ui/icons";
import { HowLink } from "@/components/buy-list/BuyListParts";
import { QUESTIONS, type BuyList, type BuyLabelKey } from "@/lib/buy-list";

type Bi = { en: string; bn: string };

const TILES: { key: BuyLabelKey; label: Bi; line: Bi }[] = [
  { key: "now", label: { en: "Good price now", bn: "এখন ভালো দাম" }, line: { en: "The price looks good on our checks", bn: "আমাদের যাচাইয়ে দাম ভালো" } },
  { key: "parts", label: { en: "Buy slowly", bn: "ধীরে কিনুন" }, line: { en: "About fair. Buy over a few months", bn: "দাম মোটামুটি ন্যায্য, কয়েক মাসে কিনুন" } },
  { key: "wait", label: { en: "Wait for a price", bn: "দামের অপেক্ষা" }, line: { en: "Good companies, price stretched today", bn: "ভালো কোম্পানি, আজ দাম বেশি" } },
];

/** Shorter names for the long DSE sectors, for the business strip only. */
const SHORT: Record<string, Bi> = {
  "Pharmaceuticals & Chemicals": { en: "Pharma", bn: "ওষুধ ও রসায়ন" },
  "Financial Institutions": { en: "Finance", bn: "আর্থিক প্রতিষ্ঠান" },
  Telecommunication: { en: "Telecom", bn: "টেলিকম" },
};

const MIX_SHOWN = 4;

/** How many shares each business has on the list, biggest first. Counts only. */
function businessMix(data: BuyList): { name: Bi; n: number }[] {
  const by = new Map<string, { name: Bi; n: number }>();
  for (const it of data.items) {
    const key = it.sector || "Other";
    const cur = by.get(key);
    if (cur) cur.n += 1;
    else by.set(key, { name: SHORT[key] ?? { en: key, bn: it.sector_bn || key }, n: 1 });
  }
  return [...by.values()].sort((a, b) => b.n - a.n || a.name.en.localeCompare(b.name.en));
}

/**
 * The top of the Buy List (2026-12-06, user: "top part of this page should
 * look more stand out and attractive"): one soft blue panel, like the home
 * page's, holding the page title and lead, the three questions as tick chips,
 * the three answers as tiles that jump to their sections, and how many shares
 * come from each business. Counts only, so the same for every reader.
 */
export default function BuyListHero({ data }: { data: BuyList }) {
  const day = dayShort(data.as_of);
  const n = data.labels ?? { now: 0, parts: 0, wait: 0 };
  const mix = businessMix(data);
  const shown = mix.slice(0, MIX_SHOWN);
  const others = mix.slice(MIX_SHOWN).reduce((s, m) => s + m.n, 0);
  return (
    <section className="blh" aria-label="Today's Buy List at a glance">
      <div className="blh-main">
        <PageHeader
          className="blh-header"
          eyebrow={
            <span className="bl-eyebrow">
              <span className="blh-crown">
                <IconCrown size={16} />
                <T en="Premium" bn="প্রিমিয়াম" />
              </span>
              <span className={`blh-live${data.live_prices ? " blh-live--on" : ""}`}>
                <i aria-hidden="true" />
                {data.live_prices ? (
                  <T en={`List from ${day.en} · prices from today`} bn={`${day.bn}-এর তালিকা · আজকের দাম`} />
                ) : (
                  <T en={`Checked after the close, ${day.en}`} bn={`বাজার বন্ধের পর যাচাই, ${day.bn}`} />
                )}
              </span>
            </span>
          }
          title={<T en="Best to buy now" bn="এখন কেনার মতো সেরা শেয়ার" />}
          lead={
            data.count > 0 ? (
              <T
                en={`${data.count} strong companies passed our three questions. ${n.now} of them are at a good price today.`}
                bn={`${data.count}টি শক্তিশালী কোম্পানি আমাদের তিনটি প্রশ্নে পাস করেছে। এর ${n.now}টি আজ ভালো দামে আছে।`}
              />
            ) : (
              <T
                en={`Companies we would own for years. None of the ${data.universe} we check passes all three of our questions today.`}
                bn={`যে কোম্পানিগুলো আমরা বছরের পর বছর রাখার মতো মনে করি। আমরা যে ${data.universe}টি যাচাই করি, আজ তার কোনোটিই আমাদের তিনটি প্রশ্নে পাস করেনি।`}
              />
            )
          }
        />
        <div className="blh-qs">
          <ul aria-label="The three questions every share on the list passed">
            {QUESTIONS.map((q) => (
              <li key={q.short.en}>
                <IconCheck size={12} />
                <T en={q.short.en} bn={q.short.bn} />
              </li>
            ))}
          </ul>
          <HowLink />
        </div>
      </div>

      {data.count > 0 && (
        <div className="blh-side">
          <nav className="blh-tiles" aria-label="The three answers">
            {TILES.map((t) => (
              <a key={t.key} href={`#bl-${t.key}`} className={`blh-tile blh-tile--${t.key}`}>
                <b className="nums">{n[t.key] ?? 0}</b>
                <span>
                  <T en={t.label.en} bn={t.label.bn} />
                  <small>
                    <T en={t.line.en} bn={t.line.bn} />
                  </small>
                </span>
              </a>
            ))}
          </nav>
          {mix.length > 1 && (
            <div className="blh-mix">
              <p className="blh-mix-t">
                <T en={`Across ${mix.length} businesses`} bn={`${mix.length}টি ব্যবসা জুড়ে`} />
              </p>
              <div className="blh-mix-bar" aria-hidden="true">
                {shown.map((m) => (
                  <span key={m.name.en} style={{ flexGrow: m.n }} />
                ))}
                {others > 0 && <span style={{ flexGrow: others }} />}
              </div>
              <p className="blh-mix-k nums">
                {shown.map((m) => (
                  <span key={m.name.en}>
                    <b>{m.n}</b> <T en={m.name.en} bn={m.name.bn} />
                  </span>
                ))}
                {others > 0 && (
                  <span>
                    <b>{others}</b> <T en="others" bn="অন্যান্য" />
                  </span>
                )}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
