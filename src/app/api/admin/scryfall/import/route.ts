import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const SCRYFALL_SEARCH =
  "https://api.scryfall.com/cards/search?q=type%3Aplaneswalker+%22{name}%22&unique=prints";

type ScryfallCard = {
  id: string;
  name: string;
  printed_name?: string;
  image_uris?: { normal: string };
  card_faces?: { image_uris?: { normal: string } }[];
  set_name: string;
  set: string;
  mana_cost?: string;
};

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.isAdmin)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { nameEn, planeswalkerSlug } = await req.json();
  if (!nameEn || !planeswalkerSlug)
    return NextResponse.json({ error: "缺少参数" }, { status: 400 });

  const pw = await prisma.planeswalker.findUnique({
    where: { slug: planeswalkerSlug },
  });
  if (!pw) return NextResponse.json({ error: "鹏洛客不存在" }, { status: 404 });

  const url = SCRYFALL_SEARCH.replace("{name}", encodeURIComponent(nameEn));
  const res = await fetch(url, {
    headers: { "User-Agent": "planeswalker-encyclopedia/1.0" },
  });

  if (!res.ok) {
    const err = await res.json();
    return NextResponse.json(
      { error: err.details ?? "Scryfall 请求失败" },
      { status: 502 }
    );
  }

  const data = await res.json();
  const cards: ScryfallCard[] = data.data ?? [];

  // 只保留名字完全匹配的卡牌（避免同名误导）
  const matched = cards.filter(
    (c) => c.name === nameEn || c.name.startsWith(nameEn + " // ")
  );

  let count = 0;
  for (const card of matched) {
    const imageUrl =
      card.image_uris?.normal ??
      card.card_faces?.[0]?.image_uris?.normal ??
      null;

    await prisma.card.upsert({
      where: { scryfallId: card.id },
      create: {
        scryfallId: card.id,
        nameEn: card.name,
        nameZh: card.printed_name ?? null,
        imageUrl,
        setName: card.set_name,
        setCode: card.set,
        manaCost: card.mana_cost ?? null,
        planeswalkerEn: pw.nameEn,
      },
      update: {
        nameZh: card.printed_name ?? null,
        imageUrl,
        setName: card.set_name,
        manaCost: card.mana_cost ?? null,
      },
    });
    count++;
  }

  return NextResponse.json({ count });
}
