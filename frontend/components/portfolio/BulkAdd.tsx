"use client";

import { useMemo, useState } from "react";
import { apiAddHoldings, type LivePrice, type PortfolioHolding, type PortfolioLogEntry } from "@/lib/api";
import { MAX_BULK, readBulk } from "@/lib/bulk-add";
import type { Findable } from "@/lib/find-share";
import { companyShort, money } from "@/lib/formatters";
import Button from "@/components/ui/Button";
import Chip from "@/components/ui/Chip";
import { IconCheck } from "@/components/ui/icons";
import { toast } from "@/lib/toast";
import { T } from "@/components/i18n/T";
import { trackEvent } from "@/lib/track";

/**
 * Every share in one go (2027-01-01, user picked it from the platform ideas:
 * two of three new accounts never add a share, and adding them one by one is
 * slow). The reader types or pastes one share a line; what we read shows
 * under the box as they type, and nothing is saved until they tap Add. A line
 * without a price starts from today's price, said on its row.
 */
export default function BulkAdd({
  pool,
  priceMap,
  existingCodes,
  room,
  pid,
  lang,
  onAdded,
  onDone,
  onBusy,
}: {
  pool: Findable[];
  priceMap: Map<string, LivePrice>;
  existingCodes: Set<string>;
  /** New shares this portfolio can still take. */
  room: number;
  pid?: string;
  lang: "en" | "bn";
  onAdded: (holdings: PortfolioHolding[], log?: PortfolioLogEntry[]) => void;
  onDone: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const L = (en: string, bn: string) => (lang === "bn" ? bn : en);
  const [text, setText] = useState("");
  /** The reader's pick for a line that could be several shares, by its text. */
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const rows = useMemo(
    () =>
      readBulk(text, pool).map((l) => {
        const code = (l.share?.code ?? picks[l.who] ?? "").toUpperCase() || null;
        const today = code ? (priceMap.get(code)?.ltp ?? null) : null;
        const price = l.price ?? (today != null && today > 0 ? today : null);
        return { ...l, code, price, isToday: l.price == null && price != null, ready: !!code && l.qty != null && price != null };
      }),
    [text, pool, picks, priceMap],
  );
  const ready = rows.filter((r) => r.ready);
  const waiting = rows.length - ready.length;
  const newCodes = new Set(ready.map((r) => r.code!).filter((c) => !existingCodes.has(c)));
  const tooMany = newCodes.size > room;

  async function save() {
    if (!ready.length || tooMany || saving) return;
    setSaving(true);
    onBusy(true);
    setError("");
    try {
      const res = await apiAddHoldings(ready.map((r) => ({ trading_code: r.code!, qty: r.qty!, buy_price: r.price! })), pid);
      const n = new Set(ready.map((r) => r.code)).size;
      trackEvent("pf_bulk_saved", { n });
      onAdded(res.holdings, res.log);
      toast({
        tone: "success",
        message: (
          <T
            en={n === 1 ? "1 share added to your portfolio" : `${n} shares added to your portfolio`}
            bn={`আপনার পোর্টফোলিওতে ${n}টি শেয়ার যোগ হয়েছে`}
          />
        ),
      });
      onDone();
    } catch (err: unknown) {
      if (err instanceof Error && err.message === "AUTH_EXPIRED") return;
      setError(L("We couldn't add them. Nothing was saved. Please try again.", "যোগ করা যায়নি, কিছুই সেভ হয়নি। আবার চেষ্টা করুন।"));
    } finally {
      setSaving(false);
      onBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor="ba-text" className="text-sm font-semibold text-text-main">
          {L("Your shares, one on each line", "আপনার শেয়ার, প্রতি লাইনে একটি")}
        </label>
        <p id="ba-help" className="text-sm text-text-main">
          {L(
            "Write the name or code, then how many, then the price you paid. You can leave the price out and correct it later.",
            "নাম বা কোড, তারপর কয়টি শেয়ার, তারপর কেনার দাম লিখুন। দাম মনে না থাকলে বাদ দিন, পরে ঠিক করতে পারবেন।",
          )}
        </p>
        <textarea
          id="ba-text"
          aria-describedby="ba-help"
          rows={5}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError("");
          }}
          placeholder={"GP 100 295.50\nBRACBANK 200 48\nSQURPHARMA 50"}
          maxLength={10_000}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="input-field ba-box"
        />
      </div>

      {rows.length > 0 && (
        <ul className="ba-list" aria-label={L("What we read", "যা পাওয়া গেছে")}>
          {rows.map((r, i) => (
            <li key={`${i}-${r.text}`} className="ba-row" data-ready={r.ready ? "1" : undefined}>
              <span className="pf-added-tick ba-tick" aria-hidden="true">
                {r.ready && <IconCheck size={12} />}
              </span>
              <span className="ba-main">
                <span className="ba-name">
                  {r.code ? companyShort(priceMap.get(r.code)?.company_name) || r.code : r.who || r.text}
                  {r.code && <span className="ba-code">{r.code}</span>}
                </span>
                {!r.code && r.maybe.length > 0 && (
                  <span className="ba-pick">
                    <span>{L("Which one is it?", "কোনটি?")}</span>
                    {r.maybe.map((m) => (
                      <Chip key={m.code} onClick={() => setPicks((p) => ({ ...p, [r.who]: m.code }))}>
                        {m.code}
                      </Chip>
                    ))}
                  </span>
                )}
                {!r.code && r.maybe.length === 0 && (
                  <span className="ba-need">{L("We couldn't find this share. Check the name or code.", "এই শেয়ার পাওয়া যায়নি। নাম বা কোডটি দেখে নিন।")}</span>
                )}
                {r.code && r.qty == null && (
                  <span className="ba-need">{L("Write how many shares after the name.", "নামের পরে কয়টি শেয়ার, তা লিখুন।")}</span>
                )}
                {r.code && r.qty != null && r.price == null && (
                  <span className="ba-need">{L("Write the price you paid at the end.", "শেষে কেনার দাম লিখুন।")}</span>
                )}
                {r.ready && (
                  <span className="ba-sub nums">
                    {L(`${r.qty} shares at ${money(r.price)}`, `${r.qty}টি শেয়ার, ${money(r.price)} দামে`)}
                    {r.isToday && L(" (today's price, correct it later)", " (আজকের দাম, পরে ঠিক করতে পারবেন)")}
                  </span>
                )}
                {r.ready && existingCodes.has(r.code!) && (
                  <span className="ba-sub">
                    {L("You already own this. These are added on top.", "এটি আগে থেকেই আছে। এগুলো তার সঙ্গে যোগ হবে।")}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {rows.length >= MAX_BULK && (
        <p className="text-sm text-text-main">
          {L(`We read the first ${MAX_BULK} lines.`, `প্রথম ${MAX_BULK}টি লাইন পড়া হয়েছে।`)}
        </p>
      )}
      {tooMany && (
        <p className="form-error">
          {L(`This portfolio has room for ${room} more shares.`, `এই পোর্টফোলিওতে আর ${room}টি শেয়ার রাখা যাবে।`)}
        </p>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}

      <Button type="button" variant="primary" size="lg" block disabled={!ready.length || tooMany || saving} onClick={save}>
        {saving
          ? L("Saving…", "সেভ হচ্ছে…")
          : ready.length === 0
            ? L("Add to my portfolio", "পোর্টফোলিওতে যোগ করুন")
            : ready.length === 1
              ? L("Add 1 share", "1টি শেয়ার যোগ করুন")
              : L(`Add ${ready.length} shares`, `${ready.length}টি শেয়ার যোগ করুন`)}
      </Button>
      {waiting > 0 && ready.length > 0 && (
        <p className="text-sm text-text-main">
          {L(
            waiting === 1 ? "1 line without a tick will be left out." : `${waiting} lines without a tick will be left out.`,
            `টিক না থাকা ${waiting}টি লাইন বাদ যাবে।`,
          )}
        </p>
      )}
    </div>
  );
}
