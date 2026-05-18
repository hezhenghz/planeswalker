import { prisma } from "@/lib/prisma";
import PlaneswalkerGrid from "@/components/planeswalker-grid";

export default async function HomePage() {
  const planeswalkers = await prisma.planeswalker.findMany({
    where: { published: true },
    select: {
      id: true,
      nameZh: true,
      nameEn: true,
      slug: true,
      colors: true,
      imageUrl: true,
    },
    orderBy: { nameZh: "asc" },
  });

  return (
    <main className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-2">鹏洛客图鉴</h1>
      <p className="text-muted-foreground mb-8">
        万智牌鹏洛客故事、时间线与卡牌综合信息
      </p>
      <PlaneswalkerGrid planeswalkers={planeswalkers} />
    </main>
  );
}
