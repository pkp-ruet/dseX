import Link from "@/components/ui/Link";
import Tag from "@/components/ui/Tag";
import { IconCrown } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import type { DirectoryWarnKey, DirectoryWarning } from "@/lib/api";

const BAD: DirectoryWarnKey[] = ["z_category", "going_concern"];

/**
 * The free company list's key (2026-12-06): the four warnings built from
 * public facts, how many companies carry each, and the one line to the
 * Premium ranking. Folded so the table stays near the top.
 */
export default function DirectoryWarnings({
  warnings,
  counts,
}: {
  warnings: DirectoryWarning[];
  counts: Record<DirectoryWarnKey, number>;
}) {
  const total = Object.values(counts || {}).reduce((a, b) => a + (b || 0), 0);
  return (
    <div className="sd-key">
      <details className="sd-fold">
        <summary>
          <T
            en={`${total} companies carry a warning. What they mean`}
            bn={`${total}টি কোম্পানির পাশে সতর্কতা আছে। এগুলোর মানে কী`}
          />
        </summary>
        <ul className="sd-list">
          {warnings.map((w) => (
            <li key={w.key}>
              <Tag tone={BAD.includes(w.key) ? "bad" : "warn"}>
                <T en={w.en} bn={w.bn} />
              </Tag>
              <span className="sd-n">
                <T en={`${counts?.[w.key] ?? 0} companies`} bn={`${counts?.[w.key] ?? 0}টি কোম্পানি`} />
              </span>
              <p>
                <T en={w.line_en} bn={w.line_bn} />
              </p>
            </li>
          ))}
        </ul>
        <p className="sd-note">
          <T
            en="A company shows only its most serious warning. No warning does not mean a company is strong."
            bn="একটি কোম্পানির পাশে শুধু সবচেয়ে গুরুতর সতর্কতাটি দেখানো হয়। সতর্কতা না থাকা মানে কোম্পানি শক্তিশালী, তা নয়।"
          />
        </p>
      </details>
      <Link href="/dsestockranking?src=stocks" className="sd-rank">
        <IconCrown size={16} />
        <T en="How strong is each business? See the company ranking" bn="কোন ব্যবসা কতটা শক্তিশালী? কোম্পানির র‍্যাঙ্কিং দেখুন" />
      </Link>
    </div>
  );
}
