import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

type ScryfallCardFace = {
  name: string;
  printed_name?: string;
  image_uris?: { normal: string };
  type_line?: string;
  mana_cost?: string;
};

type ScryfallCard = {
  id: string;
  name: string;
  printed_name?: string;
  image_uris?: { normal: string };
  card_faces?: ScryfallCardFace[];
  set_name: string;
  set: string;
  collector_number: string;
  mana_cost?: string;
  type_line: string;
  colors?: string[];
  released_at: string;
  promo: boolean;
};

type ScryfallPage = {
  data: ScryfallCard[];
  has_more: boolean;
  next_page?: string;
};

function colorsFromManaCost(manaCost: string): string[] {
  const seen = new Set<string>();
  for (const m of (manaCost ?? "").matchAll(/\{([WUBRG])\}/g)) seen.add(m[1]);
  for (const m of (manaCost ?? "").matchAll(/\{([WUBRG])\/[WUBRGP]\}/g)) seen.add(m[1]);
  for (const m of (manaCost ?? "").matchAll(/\{[WUBRGP]\/([WUBRG])\}/g)) seen.add(m[1]);
  return [...seen];
}

function deriveColors(cards: ScryfallCard[], nameEn: string): string[] {
  const COLOR_ORDER = ["W", "U", "B", "R", "G"];
  const entries: { name: string; colors: string[] }[] = [];
  for (const card of cards) {
    if (card.card_faces && card.card_faces.length >= 2) {
      for (const face of card.card_faces) {
        if (face.type_line?.includes("Planeswalker"))
          entries.push({ name: face.name, colors: colorsFromManaCost(face.mana_cost ?? "") });
      }
    } else if (card.type_line?.includes("Planeswalker")) {
      entries.push({ name: card.name, colors: card.colors ?? [] });
    }
  }
  const exact = entries.filter(e => e.name === nameEn);
  if (exact.length > 0) {
    const set = new Set(exact.flatMap(e => e.colors));
    const result = COLOR_ORDER.filter(c => set.has(c));
    if (result.length > 0) return result;
  }
  const allColors = new Set(entries.flatMap(e => e.colors));
  const result = COLOR_ORDER.filter(c => allColors.has(c));
  return result.length > 0 ? result : ["C"];
}

function deriveCategory(typeLine: string): string {
  if (typeLine.includes("Planeswalker")) return "鹏洛客";
  if (typeLine.includes("Creature"))    return "生物";
  if (typeLine.includes("Instant"))     return "瞬间";
  if (typeLine.includes("Sorcery"))     return "法术";
  if (typeLine.includes("Enchantment")) return "结界";
  if (typeLine.includes("Artifact"))    return "神器";
  if (typeLine.includes("Land"))        return "土地";
  return "其他";
}

async function fetchAllScryfallCards(initialUrl: string): Promise<ScryfallCard[]> {
  const all: ScryfallCard[] = [];
  let nextUrl: string | null = initialUrl;
  while (nextUrl) {
    const res = await fetch(nextUrl, {
      headers: { "User-Agent": "planeswalker-encyclopedia/1.0" },
    });
    if (!res.ok) break;
    const page: ScryfallPage = await res.json();
    all.push(...page.data);
    nextUrl = page.has_more && page.next_page ? page.next_page : null;
  }
  return all;
}

// 以 "set_collectorNumber" 或 "set_collectorNumber_faceIndex" 为 key 建立图片映射
function buildLangImageMap(cards: ScryfallCard[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const card of cards) {
    if (card.card_faces && card.card_faces.length >= 2) {
      for (let i = 0; i < card.card_faces.length; i++) {
        const img = card.card_faces[i].image_uris?.normal;
        if (img) map.set(`${card.set}_${card.collector_number}_${i}`, img);
      }
    } else {
      const img = card.image_uris?.normal;
      if (img) map.set(`${card.set}_${card.collector_number}`, img);
    }
  }
  return map;
}

// 简体中文 > 繁体中文 > 英文
function resolveImageUrl(
  card: ScryfallCard,
  zhsMap: Map<string, string>,
  zhtMap: Map<string, string>,
  faceIndex?: number
): string | null {
  const key = faceIndex !== undefined
    ? `${card.set}_${card.collector_number}_${faceIndex}`
    : `${card.set}_${card.collector_number}`;

  if (zhsMap.has(key)) return zhsMap.get(key)!;
  if (zhtMap.has(key)) return zhtMap.get(key)!;

  return faceIndex !== undefined
    ? (card.card_faces?.[faceIndex]?.image_uris?.normal ?? null)
    : (card.image_uris?.normal ?? null);
}

// 封面图选取：完全同名 > 非 Promo > 发布日期最早
function selectCoverImageUrl(
  cards: ScryfallCard[],
  pwNameEn: string,
  zhsMap: Map<string, string>,
  zhtMap: Map<string, string>
): string | null {
  type Candidate = { nameEn: string; imageUrl: string; releasedAt: string | null; promo: boolean };
  const candidates: Candidate[] = [];

  for (const card of cards) {
    if (card.card_faces && card.card_faces.length >= 2) {
      for (let i = 0; i < card.card_faces.length; i++) {
        const imageUrl = resolveImageUrl(card, zhsMap, zhtMap, i);
        if (imageUrl) {
          candidates.push({ nameEn: card.card_faces[i].name, imageUrl, releasedAt: card.released_at ?? null, promo: card.promo ?? false });
        }
      }
    } else {
      const imageUrl = resolveImageUrl(card, zhsMap, zhtMap);
      if (imageUrl) {
        candidates.push({ nameEn: card.name, imageUrl, releasedAt: card.released_at ?? null, promo: card.promo ?? false });
      }
    }
  }

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const exactDiff = (a.nameEn === pwNameEn ? 0 : 1) - (b.nameEn === pwNameEn ? 0 : 1);
    if (exactDiff !== 0) return exactDiff;
    const promoDiff = (a.promo ? 1 : 0) - (b.promo ? 1 : 0);
    if (promoDiff !== 0) return promoDiff;
    return (a.releasedAt ?? "9999").localeCompare(b.releasedAt ?? "9999");
  });

  return candidates[0].imageUrl;
}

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

  const searchTerm = nameEn.split(/[\s,]/)[0];
  const searchQ = `name%3A${encodeURIComponent(searchTerm)}`;
  const extraParams = `&unique=prints&order=released`;

  // 并行抓取英文主数据和两种中文图片（lang 过滤必须在 q 参数内）
  const [cards, zhsCards, zhtCards] = await Promise.all([
    fetchAllScryfallCards(`https://api.scryfall.com/cards/search?q=${searchQ}${extraParams}`),
    fetchAllScryfallCards(`https://api.scryfall.com/cards/search?q=${searchQ}+lang%3Azhs${extraParams}`),
    fetchAllScryfallCards(`https://api.scryfall.com/cards/search?q=${searchQ}+lang%3Azht${extraParams}`),
  ]);

  const zhsMap = buildLangImageMap(zhsCards);
  const zhtMap = buildLangImageMap(zhtCards);

  const coverImageUrl = selectCoverImageUrl(cards, pw.nameEn, zhsMap, zhtMap);

  const derivedColors = deriveColors(cards, pw.nameEn);

  await prisma.card.deleteMany({ where: { planeswalkerEn: pw.nameEn } });

  let count = 0;

  for (const card of cards) {
    if (card.card_faces && card.card_faces.length >= 2) {
      for (let i = 0; i < card.card_faces.length; i++) {
        const face = card.card_faces[i];
        const faceTypeLine = face.type_line ?? "";

        await prisma.card.create({
          data: {
            scryfallId: `${card.id}_${i}`,
            nameEn: face.name,
            nameZh: face.printed_name ?? null,
            imageUrl: resolveImageUrl(card, zhsMap, zhtMap, i),
            setName: card.set_name,
            setCode: card.set,
            manaCost: face.mana_cost ?? card.mana_cost ?? null,
            typeLine: faceTypeLine,
            category: deriveCategory(faceTypeLine),
            releasedAt: card.released_at ?? null,
            promo: card.promo ?? false,
            planeswalkerEn: pw.nameEn,
          },
        });
        count++;
      }
    } else {
      await prisma.card.create({
        data: {
          scryfallId: card.id,
          nameEn: card.name,
          nameZh: card.printed_name ?? null,
          imageUrl: resolveImageUrl(card, zhsMap, zhtMap),
          setName: card.set_name,
          setCode: card.set,
          manaCost: card.mana_cost ?? null,
          typeLine: card.type_line ?? null,
          category: deriveCategory(card.type_line ?? ""),
          releasedAt: card.released_at ?? null,
          promo: card.promo ?? false,
          planeswalkerEn: pw.nameEn,
        },
      });
      count++;
    }
  }

  await prisma.planeswalker.update({
    where: { slug: planeswalkerSlug },
    data: {
      ...(coverImageUrl && { imageUrl: coverImageUrl }),
      colors: derivedColors,
    },
  });

  return NextResponse.json({ count });
}
