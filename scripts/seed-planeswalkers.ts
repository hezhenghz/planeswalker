/**
 * 批量填充鹏洛客内容：新增 → 导入卡牌 → AI 生成故事 → AI 生成时间线 → 上架
 * 依赖：先运行 fetch-planeswalkers.ts 生成 scripts/data/planeswalkers.json
 *
 * 运行：npx tsx scripts/seed-planeswalkers.ts
 * 可选参数：--limit 10   只处理前 N 个（测试用）
 *           --start Jace 从指定英文名开始
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { readFileSync } from "fs";
import { join } from "path";
import { PrismaClient } from "@prisma/client";
import Anthropic from "@anthropic-ai/sdk";
import { tavily } from "@tavily/core";

// ── 初始化客户端 ──────────────────────────────────────────────────────────
const prisma = new PrismaClient();

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
  baseURL: process.env.ANTHROPIC_BASE_URL,
});

const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY! });

// ── 工具函数 ──────────────────────────────────────────────────────────────
function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function toSlug(nameEn: string) {
  return nameEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

// ── Scryfall 类型定义（来自 import route）────────────────────────────────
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

// ── Scryfall 导入核心函数（内联自 import route.ts）────────────────────────
function deriveCategory(typeLine: string): string {
  if (typeLine.includes("Planeswalker")) return "鹏洛客";
  if (typeLine.includes("Creature")) return "生物";
  if (typeLine.includes("Instant")) return "瞬间";
  if (typeLine.includes("Sorcery")) return "法术";
  if (typeLine.includes("Enchantment")) return "结界";
  if (typeLine.includes("Artifact")) return "神器";
  if (typeLine.includes("Land")) return "土地";
  return "其他";
}

async function fetchAllScryfallCards(initialUrl: string): Promise<ScryfallCard[]> {
  const all: ScryfallCard[] = [];
  let nextUrl: string | null = initialUrl;
  while (nextUrl) {
    const res = await fetch(nextUrl, { headers: { "User-Agent": "planeswalker-encyclopedia/1.0" } });
    if (!res.ok) break;
    const page: ScryfallPage = await res.json();
    all.push(...page.data);
    nextUrl = page.has_more && page.next_page ? page.next_page : null;
    if (nextUrl) await sleep(120);
  }
  return all;
}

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

function resolveImageUrl(
  card: ScryfallCard,
  zhsMap: Map<string, string>,
  zhtMap: Map<string, string>,
  faceIndex?: number
): string | null {
  const key =
    faceIndex !== undefined
      ? `${card.set}_${card.collector_number}_${faceIndex}`
      : `${card.set}_${card.collector_number}`;
  if (zhsMap.has(key)) return zhsMap.get(key)!;
  if (zhtMap.has(key)) return zhtMap.get(key)!;
  return faceIndex !== undefined
    ? (card.card_faces?.[faceIndex]?.image_uris?.normal ?? null)
    : (card.image_uris?.normal ?? null);
}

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
        if (imageUrl)
          candidates.push({ nameEn: card.card_faces[i].name, imageUrl, releasedAt: card.released_at ?? null, promo: card.promo ?? false });
      }
    } else {
      const imageUrl = resolveImageUrl(card, zhsMap, zhtMap);
      if (imageUrl)
        candidates.push({ nameEn: card.name, imageUrl, releasedAt: card.released_at ?? null, promo: card.promo ?? false });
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
    // DFC 背面无法力费用 → 回退到全部鹏洛客牌颜色并集
  }
  const allColors = new Set(entries.flatMap(e => e.colors));
  const result = COLOR_ORDER.filter(c => allColors.has(c));
  return result.length > 0 ? result : ["C"];
}

async function importScryfallCards(nameEn: string, slug: string, subtypeEn?: string): Promise<number> {
  // 搜索策略：
  // 1. subtypeEn 出现在 nameEn 里 → 用 subtypeEn（如 "Jace" in "Jace Beleren"，"Windgrace" in "Lord Windgrace"）
  // 2. 否则 subtypeEn 是通用类型词（如 "Equipment"）或与卡名无关（如 "Bahamut" vs "Grand Master of Flowers"）
  //    → 用完整 nameEn 加引号精确搜索（去掉前缀 "The " 和括注）
  let searchQ: string;
  if (subtypeEn && nameEn.toLowerCase().includes(subtypeEn.toLowerCase())) {
    searchQ = `name%3A${encodeURIComponent(subtypeEn)}`;
  } else {
    const searchName = nameEn
      .replace(/^The\s+/i, "")       // 去掉 "The " 前缀
      .replace(/\s*\([^)]*\)/g, "")  // 去掉括注如 "(Bevy of Beebles)"
      .trim();
    searchQ = `name%3A${encodeURIComponent(`"${searchName}"`)}`;
  }
  const extraParams = `+type%3APlaneswalker&unique=prints&order=released`;

  const [cards, zhsCards, zhtCards] = await Promise.all([
    fetchAllScryfallCards(`https://api.scryfall.com/cards/search?q=${searchQ}${extraParams}`),
    fetchAllScryfallCards(`https://api.scryfall.com/cards/search?q=${searchQ}+lang%3Azhs${extraParams}`),
    fetchAllScryfallCards(`https://api.scryfall.com/cards/search?q=${searchQ}+lang%3Azht${extraParams}`),
  ]);

  const zhsMap = buildLangImageMap(zhsCards);
  const zhtMap = buildLangImageMap(zhtCards);
  const coverImageUrl = selectCoverImageUrl(cards, nameEn, zhsMap, zhtMap);

  const derivedColors = deriveColors(cards, nameEn);

  // 先删本角色名下的旧卡（处理重跑场景），再 upsert 避免 scryfallId 唯一约束冲突
  await prisma.card.deleteMany({ where: { planeswalkerEn: nameEn } });

  let count = 0;
  for (const card of cards) {
    if (card.card_faces && card.card_faces.length >= 2) {
      for (let i = 0; i < card.card_faces.length; i++) {
        const face = card.card_faces[i];
        const faceTypeLine = face.type_line ?? "";
        const sid = `${card.id}_${i}`;
        const cardData = {
          scryfallId: sid,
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
          planeswalkerEn: nameEn,
        };
        await prisma.card.upsert({ where: { scryfallId: sid }, create: cardData, update: cardData });
        count++;
      }
    } else {
      const cardData = {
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
        planeswalkerEn: nameEn,
      };
      await prisma.card.upsert({ where: { scryfallId: card.id }, create: cardData, update: cardData });
      count++;
    }
  }

  await prisma.planeswalker.update({
    where: { slug },
    data: {
      ...(coverImageUrl && { imageUrl: coverImageUrl }),
      colors: derivedColors,
    },
  });

  return count;
}

// ── AI 故事生成 ───────────────────────────────────────────────────────────
async function generateAndSaveStory(nameEn: string, nameZh: string, slug: string): Promise<void> {
  const searchResult = await tvly.search(
    `Magic: The Gathering planeswalker ${nameEn} lore story background history`,
    { maxResults: 8, searchDepth: "advanced" }
  );

  const sourcesText = searchResult.results
    .map((r: { title: string; url: string; content: string }, i: number) => `[${i + 1}] ${r.title}\n${r.url}\n${r.content}`)
    .join("\n\n");

  const sources = searchResult.results.map((r: { title: string; url: string }) => ({ title: r.title, url: r.url }));

  const prompt = `你是一位熟悉万智牌（Magic: The Gathering）背景故事的中文编辑。
请根据以下搜索到的英文资料，为鹏洛客「${nameEn}」（中文名：${nameZh || nameEn}）撰写一篇完整的中文介绍。

要求：
1. 使用流畅的中文写作，专有名词（位面名、人物名）使用万智牌官方中文译名
2. 内容包含：人物背景、能力觉醒、主要经历、性格特点
3. 使用 Markdown 格式，用 ## 分节
4. 长度约 800-1200 字
5. 不要编造资料中没有的情节

参考资料：
${sourcesText}

请直接输出 Markdown 正文，不要有额外说明。`;

  const message = await anthropic.messages.create({
    model: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-6",
    max_tokens: 2048,
    messages: [{ role: "user", content: prompt }],
  });

  const story = message.content[0].type === "text" ? message.content[0].text : "";

  const pw = await prisma.planeswalker.findUnique({ where: { slug } });
  if (!pw) return;

  const storyRecord = await prisma.story.upsert({
    where: { planeswalkerEn: pw.nameEn },
    create: { planeswalkerEn: pw.nameEn, content: story },
    update: { content: story },
  });

  if (sources.length) {
    await prisma.sourceLink.deleteMany({ where: { storyId: storyRecord.id } });
    await prisma.sourceLink.createMany({
      data: sources.map((s: { title: string; url: string }) => ({ title: s.title, url: s.url, storyId: storyRecord.id })),
    });
  }
}

// ── AI 时间线生成 ─────────────────────────────────────────────────────────
async function generateAndSaveTimeline(nameEn: string, nameZh: string, slug: string): Promise<void> {
  const searchResult = await tvly.search(
    `Magic: The Gathering planeswalker ${nameEn} timeline story chronological events history`,
    { maxResults: 8, searchDepth: "advanced" }
  );

  const sourcesText = searchResult.results
    .map((r: { title: string; url: string; content: string }, i: number) => `[${i + 1}] ${r.title}\n${r.url}\n${r.content}`)
    .join("\n\n");

  const prompt = `你是一位熟悉万智牌（Magic: The Gathering）背景故事的中文编辑。
请根据以下资料，为鹏洛客「${nameEn}」（中文名：${nameZh || nameEn}）整理一份按时间顺序排列的故事时间线。

要求：
1. 每个条目包含两部分：period（时间段标签，简短，如"多明纳里亚战役"）和 event（该时期发生的事件，用简洁的中文描述，1-2句话）
2. 按故事发生顺序排列，从最早开始
3. 专有名词使用万智牌官方中文译名
4. 只输出 JSON 数组，格式如下，不要有任何其他内容：
[{"period":"时间段","event":"事件描述"},...]

参考资料：
${sourcesText}`;

  const message = await anthropic.messages.create({
    model: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-6",
    max_tokens: 2048,
    messages: [{ role: "user", content: prompt }],
  });

  const raw = message.content[0].type === "text" ? message.content[0].text : "[]";
  const jsonMatch = raw.match(/\[[\s\S]*\]/);
  let entries: { period: string; event: string }[] = [];
  try {
    entries = jsonMatch ? JSON.parse(jsonMatch[0]) : [];
  } catch {
    entries = [];
  }

  const pw = await prisma.planeswalker.findUnique({ where: { slug } });
  if (!pw) return;

  await prisma.timelineEntry.deleteMany({ where: { planeswalkerEn: pw.nameEn } });
  if (entries.length > 0) {
    await prisma.timelineEntry.createMany({
      data: entries.map((e, i) => ({
        period: e.period,
        event: e.event,
        sortOrder: i,
        planeswalkerEn: pw.nameEn,
      })),
    });
  }
}

// ── 主流程 ────────────────────────────────────────────────────────────────
async function main() {
  // 读取参数
  const args = process.argv.slice(2);
  const limitArg = args.indexOf("--limit");
  const startArg = args.indexOf("--start");
  const limit = limitArg >= 0 ? parseInt(args[limitArg + 1]) : Infinity;
  const startFrom = startArg >= 0 ? args[startArg + 1] : null;

  // 读取名单
  const listPath = join(process.cwd(), "scripts", "data", "planeswalkers.json");
  let list: { nameEn: string; nameZh: string; subtypeEn?: string }[];
  try {
    list = JSON.parse(readFileSync(listPath, "utf-8"));
  } catch {
    console.error("❌ 找不到 scripts/data/planeswalkers.json，请先运行 fetch-planeswalkers.ts");
    process.exit(1);
  }

  // 应用 --start 参数
  let startIdx = 0;
  if (startFrom) {
    const idx = list.findIndex((r) => r.nameEn === startFrom);
    if (idx < 0) {
      console.error(`❌ 找不到角色 "${startFrom}"，请检查英文名`);
      process.exit(1);
    }
    startIdx = idx;
  }

  const toProcess = isFinite(limit) ? list.slice(startIdx, startIdx + limit) : list.slice(startIdx);
  console.log(`📋 共 ${list.length} 个角色，本次处理 ${toProcess.length} 个（从第 ${startIdx + 1} 个开始）\n`);

  let ok = 0;
  let skip = 0;
  let fail = 0;

  for (let i = 0; i < toProcess.length; i++) {
    const { nameEn, nameZh, subtypeEn } = toProcess[i];
    const slug = toSlug(nameEn);
    const label = `[${i + 1}/${toProcess.length}] ${nameZh || nameEn} (${nameEn})`;

    // 检查是否已存在且卡牌不为 0
    const existing = await prisma.planeswalker.findUnique({
      where: { slug },
      include: { _count: { select: { cards: true } } },
    });
    if (existing && existing._count.cards > 0) {
      console.log(`⏭  ${label} — 已存在（${existing._count.cards} 张卡牌），跳过`);
      skip++;
      continue;
    }

    process.stdout.write(`⏳ ${label} ...`);

    try {
      // 1. 创建角色记录（已存在则跳过创建）
      if (!existing) {
        await prisma.planeswalker.create({
          data: { nameZh: nameZh || nameEn, nameEn, slug, colors: [] },
        });
      }

      // 2. 导入 Scryfall 卡牌
      let cardCount = 0;
      try {
        cardCount = await importScryfallCards(nameEn, slug, subtypeEn);
      } catch (e) {
        process.stdout.write(` [卡牌导入失败: ${e instanceof Error ? e.message : e}]`);
      }

      // 3. AI 生成故事（已有故事则跳过）
      try {
        const hasstory = await prisma.story.findUnique({ where: { planeswalkerEn: nameEn } });
        if (!hasstory) await generateAndSaveStory(nameEn, nameZh || nameEn, slug);
      } catch (e) {
        process.stdout.write(` [故事生成失败: ${e instanceof Error ? e.message : e}]`);
      }

      // 4. AI 生成时间线（已有时间线则跳过）
      try {
        const hasTimeline = await prisma.timelineEntry.findFirst({ where: { planeswalkerEn: nameEn } });
        if (!hasTimeline) await generateAndSaveTimeline(nameEn, nameZh || nameEn, slug);
      } catch (e) {
        process.stdout.write(` [时间线生成失败: ${e instanceof Error ? e.message : e}]`);
      }

      // 5. 上架
      await prisma.planeswalker.update({ where: { slug }, data: { published: true } });

      console.log(` ✓ （${cardCount} 张卡牌）`);
      ok++;
    } catch (e) {
      console.log(` ✗ 失败: ${e instanceof Error ? e.message : e}`);
      fail++;
    }

    // 避免 API 限流
    if (i < toProcess.length - 1) await sleep(1500);
  }

  console.log(`\n✅ 完成：成功 ${ok}，跳过 ${skip}，失败 ${fail}`);
}

main()
  .catch((err) => {
    console.error("致命错误：", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
