"use client";

import Link from "@/components/ui/Link";
import Button from "@/components/ui/Button";
import { T } from "@/components/i18n/T";
import { IconBell, IconCheck, IconClipboardCheck, IconCrown, IconInfo, IconRedo } from "@/components/ui/icons";
import { dayShort } from "@/components/dividend-calendar/dates";
import { useLang } from "@/context/LangContext";
import { toast } from "@/lib/toast";
import { trackEvent } from "@/lib/track";
import {
  brokerList,
  JOB_WORDS,
  LEAVE_WORDS,
  LIKE_WORDS,
  PURPOSE_WORDS,
  taka,
  unitPrice,
  type Bi,
  type BuilderPlan as Plan,
  type PlanChange,
  type PlanItem,
  type PlanSummary,
} from "@/lib/portfolio-builder";
import type { CheckSummary } from "@/lib/portfolio-checks";

/**
 * One plan. Since 2026-12-20 (user: "make the page bit simple and clean, easy
 * to get the main picture, and premium looking") ONE column in three layers:
 *
 *   1 the picture — one top card: when it was built, the title, the answers
 *     in one quiet line, two big figures (money in shares · cash a year after
 *     tax) and the money split by job;
 *   2 the list — ONE list of the shares, no groups (user, later the same
 *     day: "dont mention Wait for a better price or Buy today. just give a
 *     clear list. also remove not for me"); each share one clean row (name,
 *     code · business · job, money, one reason). A share whose price is a
 *     little high today says the price to buy at, with an alert;
 *   3 the rest folded away — the numbers in full (fee, left over, our five
 *     checks), how we built it, earlier plans.
 *
 * What changed since it was built and the plan's notes sit between the card
 * and the list. `crown` marks Build again as Premium for a free reader who
 * has used the free plan. The side card, the weight bars, the black Build
 * again button and "Not for me" left the same day.
 */
export default function BuilderPlan({
  plan,
  changes = {},
  freePlan,
  crown,
  checks,
  plans,
  currentId,
  building,
  onBuildAgain,
  onBought,
  onFollowAll,
  onAlert,
  onOpenPlan,
}: {
  plan: Plan;
  /** What the plan watch noticed since the plan was built ({code: change}). */
  changes?: Record<string, PlanChange>;
  /** This is the reader's free plan (a free reader). */
  freePlan: boolean;
  crown: boolean;
  /** Our portfolio check: before (their shares alone, "start from my shares") and after. */
  checks: { before: CheckSummary | null; after: CheckSummary | null } | null;
  plans: PlanSummary[];
  currentId: string | null;
  building: boolean;
  onBuildAgain: () => void;
  onBought: () => void;
  onFollowAll: () => void;
  onAlert: (item: PlanItem) => void;
  onOpenPlan: (id: string) => void;
}) {
  const a = plan.answers;
  const t = plan.totals;
  const mine = a.start === "mine" && !!plan.held?.length;
  const invested = t.now + t.kept;
  const built = dayShort(plan.as_of, true);
  const changed = Object.entries(changes).filter(([code]) => plan.items.some((i) => i.code === code));
  const { bn } = useLang();

  // The answers as one quiet line: "A bit of everything · Profit going up · No banks".
  const answerParts: Bi[] = [
    ...(mine ? [{ en: "Added to my shares", bn: "আমার শেয়ারে যোগ" }] : []),
    PURPOSE_WORDS[a.purpose]?.chip ?? { en: "", bn: "" },
    ...a.likes.map((k) => LIKE_WORDS[k]),
    ...a.leave_out.map((k) => ({ en: `No ${LEAVE_WORDS[k].en.toLowerCase()}`, bn: `${LEAVE_WORDS[k].bn} বাদ` })),
  ];

  const copyList = async () => {
    const text = brokerList(plan, bn);
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      ok = false;
    }
    trackEvent("builder_copy_list", { ok: ok ? 1 : 0, shares: plan.items.length });
    toast(
      ok
        ? { tone: "success", message: <T en="Copied. Paste it in a message to your broker." bn="কপি হয়েছে। ব্রোকারকে মেসেজে পেস্ট করে পাঠান।" /> }
        : { tone: "error", message: <T en="Couldn't copy on this phone." bn="এই ফোনে কপি করা যায়নি।" /> },
    );
  };

  const again = (
    <>
      <IconRedo size={16} />
      <T en="Build again" bn="আবার বানান" />
      {crown && (
        <span className="pb-crown" aria-label="Premium">
          <IconCrown size={16} />
        </span>
      )}
    </>
  );

  return (
    <section className="pb" aria-labelledby="pb-title">
      {/* 1 · The picture */}
      <div className="pb-hero">
        <div className="pb-hero-top">
          <p className="pb-eye">
            {freePlan && (
              <span className="pb-badge">
                <IconCheck size={12} />
                <T en="Your free plan" bn="আপনার ফ্রি পরিকল্পনা" />
              </span>
            )}
            {plan.as_of && <T en={`Closing prices of ${built.en}`} bn={`${built.bn}-এর ক্লোজিং দামে`} />}
          </p>
          <button type="button" className="pb-again" onClick={onBuildAgain} disabled={building}>
            {again}
          </button>
        </div>

        <h2 id="pb-title" className="pb-title">
          {mine ? (
            <T en={`${taka(a.amount)} added to your shares`} bn={`আপনার শেয়ারে ${taka(a.amount)} যোগ`} />
          ) : (
            <T en={`Your ${taka(a.amount)} portfolio`} bn={`আপনার ${taka(a.amount)}-এর পোর্টফোলিও`} />
          )}
        </h2>
        <p className="pb-answers">
          <T en={answerParts.map((p) => p.en).join(" · ")} bn={answerParts.map((p) => p.bn).join(" · ")} />
        </p>

        {plan.items.length > 0 && (
          <dl className="pb-figs">
            <div>
              <dt>
                <T en="Money in shares" bn="শেয়ারে টাকা" />
              </dt>
              <dd className="num">{taka(invested)}</dd>
              <dd className="pb-figs-sub">
                <T
                  en={`${t.shares} ${t.shares === 1 ? "share" : "shares"} in ${t.businesses} ${t.businesses === 1 ? "business" : "businesses"}`}
                  bn={`${t.businesses}টি ব্যবসায় ${t.shares}টি শেয়ার`}
                />
              </dd>
            </div>
            <div>
              <dt>
                {mine ? (
                  <T en="More cash a year" bn="বছরে বাড়তি নগদ" />
                ) : (
                  <T en="Cash a year" bn="বছরে নগদ" />
                )}
              </dt>
              <dd className="num">{taka(t.cash_year)}</dd>
              <dd className="pb-figs-sub">
                <T en="at last year's dividends, after tax" bn="গত বছরের হারে, করের পর" />
              </dd>
            </div>
          </dl>
        )}

        {plan.jobs.length > 0 && (
          <div className="pb-jobs">
            <div className="pb-split" aria-hidden="true">
              {plan.jobs.map((j) => (
                <i key={j.job} data-job={j.job} style={{ width: `${Math.max(2, j.pct)}%` }} />
              ))}
            </div>
            <ul className="pb-legend">
              {plan.jobs.map((j) => (
                <li key={j.job} data-job={j.job}>
                  <i aria-hidden="true" />
                  <T en={JOB_WORDS[j.job]?.en ?? ""} bn={JOB_WORDS[j.job]?.bn ?? ""} />
                  <span className="num">{j.pct}%</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {changed.length > 0 && (
        <section className="pb-changes" aria-labelledby="pb-changes-t">
          <h3 id="pb-changes-t" className="pb-k">
            <T en="Since you built this plan" bn="পরিকল্পনা বানানোর পর থেকে" />
          </h3>
          <ul>
            {changed.map(([code, c]) => (
              <li key={code} data-level={c.level}>
                <a href={`#pb-${code}`} className="pb-change-code">
                  {code}
                </a>
                <span className="min-w-0">
                  <b>
                    <T en={c.en} bn={c.bn} />
                  </b>
                  {c.body_en && (
                    <span>
                      <T en={c.body_en} bn={c.body_bn || c.body_en} />
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {plan.notes.length > 0 && (
        <ul className="pb-notes">
          {plan.notes.map((n) => (
            <li key={n.key} className="pb-note" data-key={n.key}>
              <IconInfo size={16} />
              <T en={n.en} bn={n.bn} />
            </li>
          ))}
        </ul>
      )}

      {/* 2 · The list */}
      {plan.items.length > 0 && (
        <div className="pb-group">
          <div className="pb-gh">
            <h3>
              <T en="The shares" bn="শেয়ারের তালিকা" />
            </h3>
            <span className="num">
              <T en={`${t.shares} ${t.shares === 1 ? "share" : "shares"} · ${taka(invested)}`} bn={`${t.shares}টি শেয়ার · ${taka(invested)}`} />
            </span>
          </div>
          <ul className="pb-rows">
            {plan.items.map((i) => (
              <Row key={i.code} item={i} change={changes[i.code]} onAlert={onAlert} />
            ))}
          </ul>
        </div>
      )}

      {plan.items.length > 0 && (
        <div className="pb-actions">
          <Button size="lg" block onClick={onBought}>
            <T en="I bought these: add to my portfolio" bn="কিনেছি, পোর্টফোলিওতে যোগ করুন" />
          </Button>
          <div className="pb-actions-2">
            <Button variant="quiet" size="lg" block onClick={copyList}>
              <IconClipboardCheck size={16} />
              <T en="Copy the list for your broker" bn="ব্রোকারের জন্য তালিকা কপি করুন" />
            </Button>
            <Button variant="quiet" size="lg" block onClick={onFollowAll}>
              <T en={`Follow all ${plan.items.length}`} bn={`${plan.items.length}টিই ওয়াচলিস্টে রাখুন`} />
            </Button>
          </div>
        </div>
      )}

      {/* 3 · The rest, folded away */}
      <div className="pb-more">
        {plan.items.length > 0 && (
          <details className="pb-how">
            <summary>
              <T en="The numbers in full" bn="সব হিসাব" />
            </summary>
            <dl className="pb-totals num">
              <div>
                <dt>{mine ? <T en="Shares, after this" bn="এরপর শেয়ার" /> : <T en="Shares" bn="শেয়ার" />}</dt>
                <dd>{mine ? (t.shares_after ?? t.shares) : t.shares}</dd>
              </div>
              <div>
                <dt>{mine ? <T en="Businesses, after this" bn="এরপর ব্যবসা" /> : <T en="Businesses" bn="ব্যবসা" />}</dt>
                <dd>{mine ? (t.businesses_after ?? t.businesses) : t.businesses}</dd>
              </div>
              {checks?.after && (
                <div>
                  <dt>
                    {mine ? (
                      <T en="Of our 5 checks look fine, before → after" bn="5টি মানদণ্ডের কয়টিতে অবস্থা ভালো, আগে → পরে" />
                    ) : (
                      <T en="Of our 5 checks look fine" bn="5টি মানদণ্ডের কয়টিতে অবস্থা ভালো" />
                    )}
                  </dt>
                  <dd className="pb-grades">
                    {mine && checks.before && (
                      <>
                        <ChecksFine c={checks.before} muted />
                        <span aria-hidden="true">→</span>
                      </>
                    )}
                    <ChecksFine c={checks.after} />
                  </dd>
                </div>
              )}
              {checks?.after && checks.after.lookMoney > 0 && (
                <div>
                  <dt>
                    <T en="Money that needs a look" bn="নজর দেওয়া দরকার" />
                  </dt>
                  <dd>
                    {mine && checks.before ? `${taka(checks.before.lookMoney)} → ${taka(checks.after.lookMoney)}` : taka(checks.after.lookMoney)}
                  </dd>
                </div>
              )}
              <div className="pb-totals-gap">
                <dt>
                  <T en="Money in shares" bn="শেয়ারে টাকা" />
                </dt>
                <dd>{taka(invested)}</dd>
              </div>
              <div>
                <dt>
                  <T en="Broker fee, about 0.4%" bn="ব্রোকার ফি, প্রায় 0.4%" />
                </dt>
                <dd>{taka(t.fee)}</dd>
              </div>
              <div>
                <dt>
                  <T en="Left over" bn="বাকি থাকবে" />
                </dt>
                <dd>{taka(t.left)}</dd>
              </div>
              <div className="pb-sum">
                <dt>
                  <T en="Total" bn="মোট" />
                </dt>
                <dd>{taka(t.amount)}</dd>
              </div>
            </dl>
          </details>
        )}

        {mine && plan.held && (
          <details className="pb-how">
            <summary>
              <T en={`The shares you already own · ${plan.held.length}`} bn={`আপনার আগের শেয়ার · ${plan.held.length}টি`} />
            </summary>
            <ul className="pb-held">
              {plan.held.map((h) => (
                <li key={h.code}>
                  <Link href={`/stock/${h.code}`} className="pb-name">
                    {h.code}
                  </Link>
                  <span>{h.sector ? <T en={h.sector} bn={h.sector_bn || h.sector} /> : null}</span>
                  <span className="num">{taka(h.value)}</span>
                </li>
              ))}
            </ul>
          </details>
        )}

        <details className="pb-how">
          <summary>
            <T en="How we built this plan" bn="পরিকল্পনাটি যেভাবে বানানো" />
          </summary>
          <ol>
            <li>
              <T
                en={`We started from the ${plan.pool.strong} companies our analysis rates strong today: a profit in the latest results, no serious warnings, loans under what they have saved, and traded enough. ${plan.pool.fit} of them are in category A and fit your answers and your amount.`}
                bn={`শুরু হয়েছে আজ আমাদের বিশ্লেষণে শক্তিশালী ${plan.pool.strong}টি কোম্পানি দিয়ে, যেগুলোর সর্বশেষ আর্থিক ফলে মুনাফা আছে, গুরুতর সতর্কতা নেই, ঋণ রিজার্ভের চেয়ে কম এবং যথেষ্ট লেনদেন হয়। এর মধ্যে ${plan.pool.fit}টি A ক্যাটাগরির এবং আপনার উত্তর ও টাকার অঙ্কের সঙ্গে মেলে।`}
              />
            </li>
            <li>
              <T
                en="Each share has a job: hold steady (big companies with steady profit), pay cash (cash every year), grow (profit rising over 5 years, not just one good quarter) or low price (under our fair price). What the money is for sets how much goes to each job. A company with a warning worth reading ranks a little lower."
                bn="প্রতিটি শেয়ারের একটি ভূমিকা থাকে: স্থির ভিত্তি (স্থির মুনাফার বড় কোম্পানি), নগদ দেয় (প্রতি বছর নগদ ডিভিডেন্ড), বাড়ছে (শুধু এক প্রান্তিক নয়, 5 বছর ধরে মুনাফা বাড়ছে) বা কম দামে (আমাদের ন্যায্য দামের নিচে)। আপনার লক্ষ্য অনুযায়ী ঠিক হয় কোন ভূমিকায় কতটা টাকা যাবে। পড়ে দেখার মতো সতর্কতা থাকলে কোম্পানিটি বাছাইয়ে কিছুটা পিছিয়ে যায়।"
              />
            </li>
            <li>
              <T
                en="No share gets more than 20% of the money, and a share picked to grow or for its low price at most 15%. No business gets more than 30%, and banks, finance companies and insurers together stay under 30%."
                bn="কোনো শেয়ারে মোট টাকার 20%-এর বেশি রাখা হয় না, প্রবৃদ্ধি বা কম দামের জন্য বাছাই করা শেয়ারে 15%-এর বেশি নয়। কোনো ব্যবসায় 30%-এর বেশি নয়, আর ব্যাংক, আর্থিক প্রতিষ্ঠান ও বিমা মিলিয়ে থাকে 30%-এর কম।"
              />
            </li>
            <li>
              <T
                en="Most shares are priced under the middle of our fair price today. A strong company whose price is a little high today comes with the price to buy it at, and its money counts at that price."
                bn="বেশিরভাগ শেয়ারের দাম আজ আমাদের ন্যায্য দামের মাঝামাঝির নিচে। কোনো শক্তিশালী কোম্পানির দাম আজ কিছুটা বেশি হলে কোন দামে কিনবেন তা দেওয়া থাকে, আর তার টাকা সেই দামেই ধরা হয়।"
              />
            </li>
            <li>
              <T
                en="Whole shares only, with the broker's fee set aside first, so the plan never costs more than your amount."
                bn="শুধু পূর্ণ শেয়ার ধরা হয়, ব্রোকারের ফি-ও আগেই আলাদা রাখা হয়; তাই পরিকল্পনা কখনো আপনার টাকার বেশি খরচ করে না।"
              />
            </li>
          </ol>
        </details>

        {plans.length > 1 && (
          <details className="pb-how">
            <summary>
              <T en={`Your plans · ${plans.length}`} bn={`আপনার পরিকল্পনা · ${plans.length}টি`} />
            </summary>
            <ul className="pb-kept">
              {plans.map((p) => {
                const d = dayShort(p.created_at?.slice(0, 10));
                const on = p.id === currentId;
                return (
                  <li key={p.id}>
                    <button type="button" aria-current={on ? "true" : undefined} onClick={() => onOpenPlan(p.id)}>
                      <span className="num">{taka(p.answers.amount)}</span>
                      <span>
                        <T en={PURPOSE_WORDS[p.answers.purpose]?.chip.en ?? ""} bn={PURPOSE_WORDS[p.answers.purpose]?.chip.bn ?? ""} />
                      </span>
                      <span className="pb-kept-d">
                        <T en={`${p.shares} shares · ${d.en}`} bn={`${p.shares}টি শেয়ার · ${d.bn}`} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </details>
        )}
      </div>

      <div className="pb-end">
        <button type="button" className="pb-again pb-again--wide" onClick={onBuildAgain} disabled={building}>
          {again}
        </button>
        <p className="pb-again-note">
          <T en="Try another amount, purpose or kind of company." bn="অন্য অঙ্ক, অন্য লক্ষ্য বা অন্য ধরনের কোম্পানি দিয়ে চেষ্টা করুন।" />
        </p>
        <p className="pb-fine">
          <T
            en="A plan from our analysis, not investment advice. Read each share's analysis before you buy."
            bn="পরিকল্পনাটি আমাদের বিশ্লেষণ থেকে বানানো; এটি বিনিয়োগ পরামর্শ নয়। কেনার আগে প্রতিটি শেয়ারের বিশ্লেষণ পড়ে নিন।"
          />
        </p>
      </div>
    </section>
  );
}

/** "3 of 5" in the tone of its count (all fine = green). */
function ChecksFine({ c, muted = false }: { c: CheckSummary; muted?: boolean }) {
  return (
    <span className="pb-count" data-all={c.fine === c.total ? "" : undefined} data-muted={muted ? "" : undefined}>
      <T en={`${c.fine} of ${c.total}`} bn={`${c.total}টির ${c.fine}টি`} />
    </span>
  );
}

function Row({
  item,
  change,
  onAlert,
}: {
  item: PlanItem;
  change?: PlanChange;
  onAlert: (item: PlanItem) => void;
}) {
  const wait = item.state === "wait";
  return (
    <li className="pb-row" id={`pb-${item.code}`} data-job={item.job}>
      <div className="pb-row-top">
        <span className="pb-dot" aria-hidden="true" />
        <div className="pb-row-id">
          <Link href={`/stock/${item.code}`} className="pb-name">
            {item.name}
          </Link>
          <span className="pb-meta">
            {item.code}
            {item.sector ? (
              <>
                {" · "}
                <T en={item.sector} bn={item.sector_bn || item.sector} />
              </>
            ) : null}
            {" · "}
            <span className="pb-meta-job">
              <T en={JOB_WORDS[item.job]?.en ?? ""} bn={JOB_WORDS[item.job]?.bn ?? ""} />
            </span>
          </span>
        </div>
        <div className="pb-amt num">
          <b>{taka(item.amount)}</b>
          <span>
            <T en={`${item.qty} × ${unitPrice(wait ? item.wait_under : item.price)}`} bn={`${item.qty}টি × ${unitPrice(wait ? item.wait_under : item.price)}`} />
          </span>
        </div>
      </div>

      {(item.adds_to || change) && (
        <div className="pb-tags">
          {item.adds_to && (
            <span className="pb-tag">
              <T en="Adds to yours" bn="আপনার শেয়ারে যোগ" />
            </span>
          )}
          {change && (
            <span className="pb-tag" data-level={change.level}>
              <T en={change.en} bn={change.bn} />
            </span>
          )}
        </div>
      )}

      {wait && item.wait_under != null && (
        <p className="pb-wait num">
          <b>
            <T en={`Buy at ${unitPrice(item.wait_under)} or less`} bn={`${unitPrice(item.wait_under)} বা তার কমে কিনুন`} />
          </b>
          <span>
            <T en={`Today ${unitPrice(item.price)}`} bn={`আজ ${unitPrice(item.price)}`} />
          </span>
        </p>
      )}

      <p className="pb-why">
        <T en={item.why.en} bn={item.why.bn} />
      </p>
      {item.watch && (
        <p className="pb-watch" data-level={item.watch.level || "amber"}>
          <T en={item.watch.en} bn={item.watch.bn} />
        </p>
      )}

      <div className="pb-row-foot">
        <Link href={`/stock/${item.code}#ch-analysis`} className="pb-read">
          <T en="Read our analysis ›" bn="বিশ্লেষণ পড়ুন ›" />
        </Link>
        {wait && item.wait_under != null && (
          <button type="button" className="pb-alert" onClick={() => onAlert(item)}>
            <IconBell size={16} />
            <T en={`Alert me at ${unitPrice(item.wait_under)}`} bn={`${unitPrice(item.wait_under)} হলে জানান`} />
          </button>
        )}
      </div>
    </li>
  );
}
