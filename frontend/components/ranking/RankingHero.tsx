import PageHeader from "@/components/ui/PageHeader";
import { T } from "@/components/i18n/T";
import { IconCrown } from "@/components/ui/icons";

type Bi = { en: string; bn: string };

/**
 * The top of the ranking (2026-12-08, one plain list): the date, the title
 * and one line. No group tiles or counts: the list itself says where the
 * strong and the weak companies sit.
 */
export default function RankingHero({ total, day }: { total: number; day: Bi | null }) {
  return (
    <PageHeader
      className="rkh"
      eyebrow={
        <span className="rkh-eye">
          <span className="rkh-crown">
            <IconCrown size={16} />
            <T en="Premium" bn="প্রিমিয়াম" />
          </span>
          {day && <T en={`Ranked after the close, ${day.en}`} bn={`লেনদেন শেষে সাজানো, ${day.bn}`} />}
        </span>
      }
      title={<T en="DSE company ranking" bn="ডিএসই কোম্পানি র‍্যাঙ্কিং" />}
      lead={
        <T
          en={`All ${total} listed companies, from the strongest business to the weakest. The higher a company sits, the more of our four checks it passes.`}
          bn={`তালিকাভুক্ত ${total}টি কোম্পানি, সবচেয়ে শক্তিশালী ব্যবসা থেকে সবচেয়ে দুর্বল পর্যন্ত। যত উপরে, আমাদের চারটি মানদণ্ডের তত বেশিতে উত্তীর্ণ।`}
        />
      }
    />
  );
}
