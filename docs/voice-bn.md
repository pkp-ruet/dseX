# TopStockBD in Bengali

How the Bengali half of the site is written. Decided 2026-12-07: the user
picked tone A ("business desk") on the sample page
https://claude.ai/artifact/83L61ngNjer4SpjbBodXec. This guide sits beside
`docs/voice.md`, which still holds for both languages (one language per page,
Western digits, no track record, no advice beyond the Buy List). Where the two
disagree on Bengali, this one wins.

## The problem it fixes

The Bengali used to be written by mirroring the English sentence by sentence,
under English-first rules. It read as a translation: a subject in every
sentence ("এর" 650 times, "এটি" 210), long home-made phrases instead of the
words investors use ("জমানো টাকা" for reserves, "বছরের মুনাফার সমান দাম"
for P/E), one word for every kind of check ("যাচাই" 356 times), menus that
asked questions in the first person ("এখন কী কিনব?"), and the same word
spelled two ways (সাথে / সঙ্গে, bKash / বিকাশ).

## The voice: business desk

Write the way the business pages of a national daily write: standard চলিত
Bengali, confident, short, exact. Polite আপনি, never chatty, never
officialese. The reader should feel a serious financial publication is
talking to them.

## Rules

1. **Write the Bengali sentence, don't translate the English one.** The two
   halves must say the same facts, but they may differ in shape: split or
   join sentences, change the order, drop a clause English needs and
   Bengali doesn't. Read it aloud. If it sounds like a translation, rewrite it.
2. **Drop the subject when the page already says who.** On a company's page
   the company is the subject; don't open every sentence with "এর", "এটি",
   "কোম্পানিটি". At most one "এর" in a sentence.
   - ✕ আমাদের যাচাইয়ে এর মুনাফা দুর্বল।
   - ✓ মুনাফার দিক থেকে কোম্পানিটি দুর্বল।
3. **Every sentence has a finished verb.** A verbless fragment is fine only
   as a label, a chip or a heading.
   - ✕ ডিভিডেন্ড আয়ের জন্য এই শেয়ার নয়।
   - ✓ ডিভিডেন্ড আয়ের জন্য শেয়ারটি উপযুক্ত নয়।
4. **Menus and labels name the thing; they don't ask in the first person.**
   - ✕ এখন কী কিনব? · আমার টাকা কেমন আছে, কী করব? · কোন শেয়ারগুলো দেখব?
   - ✓ আজ কেনার মতো শেয়ার · আপনার বিনিয়োগের অবস্থা ও করণীয় · শেয়ার খুঁজুন ও বাছাই করুন
   A question is fine where the page answers it (the analysis cards: "মুনাফা
   কি বাড়ছে?").
5. **Sound sure.** Present or future, not the hypothetical "-তাম"
   ("আজ আমরা যা কিনতাম" → "আজ কেনার উপযোগী শেয়ার").
6. **Conditions are verbs, not a list of verbal nouns.**
   - ✕ গ্রেড নামা, 5% দরপতন, ডিভিডেন্ড কমা
   - ✓ গ্রেড কমলে, এক দিনে দাম 5% পড়লে, ডিভিডেন্ড কমলে
7. **No English idioms in Bengali clothes.** "Eat into" is not
   "খেয়ে ফেলা"; a reason is not "সত্যি", it "খাটে"; "press the company"
   is not "কোম্পানিতে চাপ দিন".
8. **Market words: use what investors already say** (the word list below),
   with one exception. **The stock page's Analysis tab** (`plain_view.py`)
   keeps the 2026-12-07 plain-words rule (no পিই / ইপিএস / এনএভি there, the
   test enforces it); there use the plain word from the list, never a
   home-made phrase. Everywhere else (Numbers, Buy List, research, Premium,
   portfolio, notifications) the market word is right.
9. **People get the honorific**: তাঁরা, তাঁদের for founders, directors,
   investors.
10. **Numbers**: Western digits, at most three figures in a sentence, ৳ before
    the amount, "টি" after a count (14টি), "%" without a space.

## Word list

Use these. The left column is retired.

| Don't write | Write | Note |
|---|---|---|
| জমানো টাকা, জমানো মুনাফা (reserves) | রিজার্ভ | Analysis tab: সঞ্চিত মুনাফা |
| বছরের মুনাফার সমান দাম (P/E) | পিই | Analysis tab: say cheap / costly in words |
| আসল টাকা, আসল নগদ | নগদ, নগদ টাকা | |
| কাগুজে মুনাফা | হিসাবের মুনাফা | "শুধু হিসাবের খাতায়" |
| নিজের টাকার ভরসা, নিজের টাকা (equity) | নিজস্ব মূলধন | |
| আমাদের যাচাইয়ে | (drop it) / আমাদের মূল্যায়নে, once | The page already says it is ours |
| N টি যাচাই ঠিক / পাস | Nটি মানদণ্ডে উত্তীর্ণ | Safety checks: নিরাপত্তা মানদণ্ড |
| যাচাই (noun, "a check") | মানদণ্ড · মূল্যায়ন · পরীক্ষা | The verb "যাচাই করুন" stays; "পোর্টফোলিও যাচাই" is the Check tab's name |
| অনুসরণ করা শেয়ার, ফলো করা | ওয়াচলিস্টের শেয়ার, ওয়াচলিস্টে রাখা | |
| ভিজিট | শেষবার দেখার পর / আসার পর | |
| চাপ দিন | ট্যাপ করুন | |
| সাথে | সঙ্গে | |
| বেশির ভাগ | বেশিরভাগ | |
| bKash, Nagad (in Bengali text) | বিকাশ, নগদ | |
| ফ্রি (in running prose) | বিনা খরচে / ফ্রি | "ফ্রি" stays on tags, plans and buttons |
| সামলানোর মতো ঋণ | নিয়ন্ত্রণযোগ্য ঋণ | |
| টাকা সরানো | বিনিয়োগ কমিয়ে আনা | |
| উত্তীর্ণ হয়নি, ফেল | মানদণ্ডে টেকেনি | |
| বোর্ড সভা, বোর্ড মিটিং | পর্ষদ সভা | |
| ফেস ভ্যালু | অভিহিত মূল্য | |
| মালিক (sponsors) | উদ্যোক্তা-পরিচালক | |
| যাঁরা কোম্পানি চালান | পরিচালনায় যুক্ত ব্যক্তিরা | |
| official close | সমাপনী দাম | |
| P/E as a filter or glossary name | মূল্য-আয় অনুপাত (পিই) | the market word itself is পিই |
| কাগজে-কলমে, কাগজে | হিসাবের খাতায় | |
| বেচা | বিক্রি | |

Kept from `voice.md` (user decisions): শেয়ার, কোম্পানি, পেজ, সেক্টর,
প্রান্তিক, ডিভিডেন্ড, রেকর্ড ডেট, এজিএম, ক্যাটাগরি, উদ্যোক্তা-পরিচালক,
ওয়াচলিস্ট, পোর্টফোলিও, প্রিমিয়াম, and the tab names এক্সপ্লোর, আপডেট,
আর্থিক তথ্য, এনালাইসিস.

## Before and after

| Before | After |
|---|---|
| আজকের দামে এর 14 বছরের মুনাফার সমান দাম দিচ্ছেন; সাধারণত লাগে 11 বছরের। | পিই এখন 14, যেখানে এর স্বাভাবিক পিই 11-এর আশপাশে। |
| যত মুনাফা দেখিয়েছে, প্রায় পুরোটাই আসল টাকা হয়ে এসেছে। | ঘোষিত মুনাফার প্রায় পুরোটাই নগদে এসেছে। |
| ঋণ আছে, কিন্তু এর বিপরীতে জমানো টাকা নেই। | ঋণ আছে, কিন্তু রিজার্ভ নেই। |
| বড় ঋণ মুনাফা খেয়ে ফেলতে পারে আর ডিভিডেন্ড থামিয়ে দিতে পারে। | বড় ঋণের সুদে মুনাফা কমে যেতে পারে, ডিভিডেন্ডও বন্ধ হতে পারে। |
| 16টির 14টি যাচাই ঠিক | 16টি মানদণ্ডের 14টিতে উত্তীর্ণ |
| ফ্রি। কার্ড লাগবে না। লাগে প্রায় 30 সেকেন্ড। | বিনা খরচে। কোনো কার্ড লাগবে না, সময় লাগবে মাত্র 30 সেকেন্ড। |

## Guards

- `frontend/scripts/design-lint.mjs` fails, in any Bengali string of any
  frontend file, a wrong spelling (সাথে, বেশির ভাগ, bKash / Nagad) and a
  retired phrase (the main ones from the left column above). The search
  keywords in `GlobalSearch.tsx` (`BN_KEYWORDS`) get only the spelling rule:
  they are the words readers type.
- `backend/tests/test_bengali_voice.py` does the same for every module in
  `backend/services/`.
- First-person "কী কিনব / কী করব" fails; the second-person "কী কিনবেন /
  কী করবেন" is fine.

## Rollout

Done (2026-12-07): the whole site, about 3,000 strings in some 400 files:
menus, home, Premium, the stock page and report, the Buy List, Explore and
lists, the screener, compare, research, the calendar, market pages,
portfolio and its guide and builder, notifications, pushes, emails, the
morning brief and Friday letter, legal pages, the Learn lessons and the
Bengali blog. Not changed on purpose: strings with a mirrored copy checked by
`backend/tests/test_agreement.py` unless both sides were changed together,
strings that code compares, and SEO keywords.

Next: a native Bengali finance writer reads the most-used pages (home, stock
page, Buy List, portfolio, Premium) once.
