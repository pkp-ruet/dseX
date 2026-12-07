import type { Metadata } from "next";
import Link from "@/components/ui/Link";
import PageHeader from "@/components/ui/PageHeader";
import { notFound } from "next/navigation";
import { BLOG_POSTS, getBlogPost, getBlogCategory } from "@/lib/blog-bn";
import { BLOG_TO_LEARN, blogLanguages } from "@/lib/i18n-pairs";
import ArticleLangNote from "@/components/i18n/ArticleLangNote";
import ArticleContents, { sectionId } from "@/components/learn/ArticleContents";
import LessonPage from "@/components/learn/LessonPage";
import { LESSONS, lessonBySlug, lessonHref } from "@/lib/learn/lessons";
import type { Lang, Lesson } from "@/lib/learn/types";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://www.topstockbd.com";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return [...LESSONS.map((x) => ({ slug: x.slug.bn })), ...BLOG_POSTS.map((p) => ({ slug: p.slug }))];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const lesson = lessonBySlug("bn", slug);
  if (lesson) return lessonMetadata(lesson, "bn");
  const post = getBlogPost(slug);
  if (!post) return {};
  return {
    title: post.title,
    description: post.description,
    keywords: [
      post.title,
      "শেয়ার বাজার",
      "শেয়ার বাজার বাংলা",
      "ডিএসই",
      "ঢাকা স্টক এক্সচেঞ্জ",
      "বাংলায় বিনিয়োগ",
      "TopStockBD",
    ],
    alternates: { canonical: `/blog/${slug}`, languages: blogLanguages(slug) },
    openGraph: {
      title: post.title,
      description: post.description,
      url: `/blog/${slug}`,
      type: "article",
      locale: "bn_BD",
    },
  };
}

function lessonMetadata(lesson: Lesson, lang: Lang): Metadata {
  const title = lesson.seoTitle?.[lang] ?? lesson.title[lang];
  return {
    title,
    description: lesson.summary[lang],
    keywords: lesson.keywords[lang].split(",").map((k) => k.trim()),
    alternates: {
      canonical: lessonHref(lesson, lang),
      languages: { en: lessonHref(lesson, "en"), bn: lessonHref(lesson, "bn"), "x-default": lessonHref(lesson, "en") },
    },
    openGraph: {
      title,
      description: lesson.summary[lang],
      url: lessonHref(lesson, lang),
      type: "article",
      ...(lang === "bn" ? { locale: "bn_BD" } : {}),
    },
  };
}

function buildJsonLd(slug: string, title: string, description: string) {
  return [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: title,
      description,
      url: `${BASE_URL}/blog/${slug}`,
      inLanguage: "bn",
      publisher: {
        "@type": "Organization",
        name: "TopStockBD",
        url: BASE_URL,
      },
      about: {
        "@type": "Thing",
        name: "Dhaka Stock Exchange investing",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: BASE_URL },
        { "@type": "ListItem", position: 2, name: "শিখুন", item: `${BASE_URL}/blog` },
        { "@type": "ListItem", position: 3, name: title, item: `${BASE_URL}/blog/${slug}` },
      ],
    },
  ];
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const lesson = lessonBySlug("bn", slug);
  if (lesson) return <LessonPage lesson={lesson} lang="bn" />;
  const post = getBlogPost(slug);
  if (!post) notFound();

  const category = getBlogCategory(post.categoryId);
  const related = BLOG_POSTS.filter(
    (p) => p.categoryId === post.categoryId && p.slug !== post.slug,
  ).slice(0, 4);

  return (
    <div lang="bn" className="font-bn page-narrow space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(buildJsonLd(slug, post.title, post.description)),
        }}
      />

      {/* Breadcrumb */}
      <nav
        aria-label="breadcrumb"
        className="flex flex-wrap items-center gap-2 text-sm font-medium text-text-muted"
      >
        <Link href="/" className="hover:text-primary transition-colors">হোম</Link>
        <span aria-hidden="true" className="opacity-50">/</span>
        <Link href="/blog" className="hover:text-primary transition-colors">শিখুন</Link>
        <span aria-hidden="true" className="opacity-50">/</span>
        <span className="text-text-muted">{post.title}</span>
      </nav>

      <PageHeader
        size="article"
        eyebrow={<>{category?.label ?? "বাংলা ব্লগ"} · {post.readTime}</>}
        title={post.title}
        lead={post.description}
      />

      <ArticleLangNote
        articleLang="bn"
        pairHref={BLOG_TO_LEARN[slug] ? `/learn/${BLOG_TO_LEARN[slug]}` : undefined}
      />

      {/* Contents for long pieces (numbered — the sections are read in order) */}
      <ArticleContents headings={post.sections.map((x) => x.heading)} label="এই লেখায়" bn />

      {/* Article body */}
      <article className="space-y-9">
        {post.sections.map((section, si) => (
          <section key={section.heading} id={sectionId(section.heading, si)} className="space-y-3.5 scroll-mt-24">
            <h2 className="text-xl sm:text-2xl font-bold leading-[1.4] tracking-tight text-text-main">
              {section.heading}
            </h2>
            {Array.isArray(section.body) ? (
              <ul className="space-y-3">
                {section.body.map((item, i) => (
                  <li
                    key={i}
                    className="flex gap-3 text-lg leading-[1.85] text-text-main"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-[0.7em] h-[7px] w-[7px] shrink-0 rounded-full bg-primary"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-lg leading-[1.9] text-text-main">
                {section.body}
              </p>
            )}
          </section>
        ))}
      </article>

      {/* More in this category */}
      {related.length > 0 && (
        <section className="space-y-4 pt-2">
          <h2 className="text-base font-semibold tracking-tight text-text-main">
            আরও পড়ুন: {category?.label ?? "বাংলা ব্লগ"}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {related.map((p) => (
              <Link
                key={p.slug}
                prefetch={false}
                href={`/blog/${p.slug}`}
                className="soft-card hover-lift group flex items-center gap-3.5 p-4"
              >
                <span className="text-2xl shrink-0" aria-hidden="true">{p.icon}</span>
                <span className="min-w-0">
                  <span className="block font-semibold text-text-main leading-snug group-hover:text-primary transition-colors">
                    {p.title}
                  </span>
                  <span className="mt-0.5 block text-xs text-text-muted">{p.readTime}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Closing CTA */}
      <section className="soft-card p-6 sm:p-7 text-center space-y-4">
        <p className="text-lg font-semibold text-text-main">
          এবার শেখাটা কাজে লাগানোর পালা।
        </p>
        <p className="text-base leading-[1.8] text-text-muted max-w-md mx-auto">
          আর্থিক হিসাবের বিচারে কোন কোম্পানিগুলো সবচেয়ে শক্তিশালী, এক নজরে দেখে নিন। স্প্রেডশিট বা বার্ষিক প্রতিবেদন ঘাঁটার দরকার নেই।
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-1">
          <Link href="/dsestockranking" className="btn-primary">
            সেরা স্কোরের শেয়ার দেখুন
          </Link>
          <Link href="/blog" className="btn-quiet">
            ← সব পাঠ
          </Link>
        </div>
      </section>
    </div>
  );
}
