import { notFound } from "next/navigation";
import Image from "next/image";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ColorDot from "@/components/color-dot";
import CardList from "@/components/card-list";
import MarkdownContent from "@/components/markdown-content";
import PlaneswalkerSidebar from "@/components/planeswalker-sidebar";

const getCachedPlaneswalker = unstable_cache(
  async (slug: string) =>
    prisma.planeswalker.findUnique({
      where: { slug, published: true },
      include: {
        story: { include: { sources: true } },
        timeline: { orderBy: { sortOrder: "asc" } },
        cards: { orderBy: [{ releasedAt: "asc" }, { nameEn: "asc" }] },
      },
    }),
  ["pw"],
  { revalidate: 3600, tags: ["planeswalker"] }
);

const getCachedAllPws = unstable_cache(
  async () =>
    prisma.planeswalker.findMany({
      where: { published: true },
      select: { nameZh: true, slug: true },
      orderBy: { nameZh: "asc" },
    }),
  ["pws-list"],
  { revalidate: 3600, tags: ["planeswalker"] }
);

export async function generateStaticParams() {
  const pws = await prisma.planeswalker.findMany({
    where: { published: true },
    select: { slug: true },
  });
  return pws.map((pw) => ({ slug: pw.slug }));
}

export default async function PlaneswalkerPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const [pw, allPws] = await Promise.all([
    getCachedPlaneswalker(slug),
    getCachedAllPws(),
  ]);

  if (!pw) notFound();

  return (
    <div className="flex min-h-screen">
      <PlaneswalkerSidebar currentSlug={slug} allPws={allPws} />
      <main className="flex-1 min-w-0 px-6 py-8">
      {/* 头部：图片 + 基础信息 */}
      <div className="flex flex-col sm:flex-row gap-6 mb-8">
        <div className="w-full sm:w-48 shrink-0">
          <div className="aspect-[3/4] relative rounded-lg overflow-hidden bg-muted">
            {pw.imageUrl ? (
              <Image src={pw.imageUrl} alt={pw.nameZh} fill className="object-cover" />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-sm">
                暂无图片
              </div>
            )}
          </div>
        </div>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{pw.nameZh}</h1>
          <p className="text-lg text-muted-foreground mt-1">{pw.nameEn}</p>
          <div className="flex gap-1.5 mt-3">
            {pw.colors.map((c) => (
              <ColorDot key={c} color={c} size="md" />
            ))}
          </div>
          <Separator className="my-4" />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">卡牌数量</dt>
            <dd>{pw.cards.length} 张</dd>
          </dl>
        </div>
      </div>

      {/* 标签页：故事 / 时间线 / 卡牌 */}
      <Tabs defaultValue="story">
        <TabsList>
          <TabsTrigger value="story">故事</TabsTrigger>
          <TabsTrigger value="timeline">时间线</TabsTrigger>
          <TabsTrigger value="cards">卡牌列表（{pw.cards.length}）</TabsTrigger>
        </TabsList>

        <TabsContent value="story" className="mt-6">
          {pw.story ? (
            <div className="max-w-3xl">
              <MarkdownContent content={pw.story.content} />
              {pw.story.sources.length > 0 && (
                <div className="mt-8">
                  <h3 className="text-sm font-semibold text-muted-foreground mb-2">
                    信息来源
                  </h3>
                  <ul className="space-y-1">
                    {pw.story.sources.map((s) => (
                      <li key={s.id}>
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-blue-600 hover:underline"
                        >
                          {s.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="text-muted-foreground">故事内容尚未添加。</p>
          )}
        </TabsContent>

        <TabsContent value="timeline" className="mt-6">
          {pw.timeline.length > 0 ? (
            <ol className="relative border-l border-border ml-3 space-y-6 max-w-2xl">
              {pw.timeline.map((entry) => (
                <li key={entry.id} className="ml-6">
                  <span className="absolute -left-2 flex h-4 w-4 items-center justify-center rounded-full bg-foreground" />
                  <p className="text-xs text-muted-foreground mb-1">{entry.period}</p>
                  <p className="text-sm">{entry.event}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-muted-foreground">时间线尚未添加。</p>
          )}
        </TabsContent>

        <TabsContent value="cards" className="mt-6">
          <CardList cards={pw.cards} />
        </TabsContent>
      </Tabs>
    </main>
    </div>
  );
}
