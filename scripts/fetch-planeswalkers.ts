/**
 * 从 Scryfall 抓取所有鹏洛客的完整英文名和中文全名，输出到 scripts/data/planeswalkers.json
 *
 * 算法：
 * Phase 1 - 英文全名：搜索所有英文传奇鹏洛客印刷版（最旧在前），按子类型分组，
 *   优先选「无逗号且以子类型名开头」的卡（如 "Jace Beleren"），
 *   次选其他无逗号卡，最后回退到最旧的有逗号卡
 * Phase 2 - 中文名：搜索所有中文传奇鹏洛客印刷版（最旧在前），
 *   按 oracle_id 建映射，保留最早印刷的中文名
 * Phase 3 - 合并：用英文选定卡的 oracle_id 查找对应中文名
 *
 * 运行：npx tsx scripts/fetch-planeswalkers.ts
 */
import { writeFileSync, mkdirSync } from "fs";
import { join } from "path";

const SCRYFALL_HEADERS = { "User-Agent": "planeswalker-encyclopedia/1.0" };
const DELAY_MS = 120;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function safeFetch(url: string) {
  const res = await fetch(url, { headers: SCRYFALL_HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
  return res.json();
}

type EnCard = {
  name: string;
  oracle_id: string;
  type_line?: string;
};

type ZhCard = {
  oracle_id: string;
  printed_name?: string;
  type_line?: string;
  card_faces?: Array<{ printed_name?: string; type_line?: string }>;
};

type Page<T> = {
  data: T[];
  has_more: boolean;
  next_page?: string;
};

// 找到含 Planeswalker 的面的索引（用于 DFC：前 Battle / 后 Planeswalker 情况）
function planeswalkerFaceIndex(typeLine: string | undefined): number {
  if (!typeLine) return 0;
  const idx = typeLine.split(" // ").findIndex((t) => /Planeswalker/.test(t));
  return idx >= 0 ? idx : 0;
}

function extractSubtype(typeLine: string | undefined): string | null {
  if (!typeLine) return null;
  // "Legendary Planeswalker — Chandra" → "Chandra"
  // DFC: "... — Rowan // ... — Will" → "Rowan" (取第一个)
  const match = typeLine.match(/Planeswalker\s*[—–-]\s*(\S+)/);
  return match ? match[1].trim() : null;
}

type EnGroup = {
  p1?: EnCard; // 无逗号 + 以子类型开头（最佳，如 "Jace Beleren"）
  p2?: EnCard; // 无逗号 + 不以子类型开头（边缘情况，如 "Space Beleren"）
  fallback?: EnCard; // 有逗号（如 "Aragorn, the Uniter"）
};

// ── Phase 1: 按发行日期升序遍历所有英文印刷版，选出最佳全名 ──────────────
async function buildEnNameMap(): Promise<Map<string, { name: string; oracle_id: string }>> {
  const groups = new Map<string, EnGroup>();

  // unique=prints 保证按实际发行日期排序；lang:en 只取英文印刷
  let url: string | null =
    "https://api.scryfall.com/cards/search?q=type%3ALegendary+type%3APlaneswalker+lang%3Aen&unique=prints&order=released&dir=asc";

  console.log("Phase 1: 遍历英文传奇鹏洛客印刷版（最旧在前）...");
  let page = 1;
  let totalCards = 0;

  while (url) {
    const data: Page<EnCard> = await safeFetch(url);
    totalCards += data.data.length;

    for (const card of data.data) {
      const subtype = extractSubtype(card.type_line);
      if (!subtype) continue;

      // DFC：取 Planeswalker 所在面的名字（如 Battle+Planeswalker DFC 取后面；普通 DFC 取前面）
      const faceIdx = planeswalkerFaceIndex(card.type_line);
      const firstName = card.name.split(" // ")[faceIdx] ?? card.name;

      const group = groups.get(subtype) ?? {};

      // 优先级 1：无逗号 + 以子类型开头（如 "Jace Beleren" 以 "Jace" 开头）
      if (!group.p1 && !firstName.includes(",") && firstName.startsWith(subtype)) {
        group.p1 = { ...card, name: firstName };
      }
      // 优先级 2：无逗号 + 不以子类型开头（如 "Space Beleren" 与子类型 "Jace" 不匹配）
      else if (!group.p2 && !firstName.includes(",")) {
        group.p2 = { ...card, name: firstName };
      }
      // 优先级 3：兜底（有逗号，如 "Aragorn, the Uniter"）
      else if (!group.fallback) {
        group.fallback = { ...card, name: firstName };
      }

      groups.set(subtype, group);
    }

    console.log(`  第 ${page} 页，已处理 ${data.data.length} 张，覆盖子类型 ${groups.size} 个`);
    url = data.has_more && data.next_page ? data.next_page : null;
    page++;
    if (url) await sleep(DELAY_MS);
  }

  // 按优先级选定每个子类型的最佳卡
  const result = new Map<string, { name: string; oracle_id: string }>();
  for (const [subtype, group] of groups) {
    const selected = group.p1 ?? group.p2 ?? group.fallback;
    if (selected) result.set(subtype, { name: selected.name, oracle_id: selected.oracle_id });
  }

  console.log(`  共 ${totalCards} 张英文印刷版，选定 ${result.size} 个子类型的全名\n`);
  return result;
}

// ── Phase 2: 抓取所有中文印刷版，按 oracle_id 建映射（保留最早版本）────────
async function buildZhMap(): Promise<Map<string, string>> {
  const map = new Map<string, string>();

  let url: string | null =
    "https://api.scryfall.com/cards/search?q=type%3ALegendary+type%3APlaneswalker+lang%3Azhs&unique=prints&order=released&dir=asc";

  console.log("Phase 2: 遍历中文传奇鹏洛客印刷版（最旧在前）...");
  let page = 1;

  while (url) {
    const data: Page<ZhCard> = await safeFetch(url);

    for (const card of data.data) {
      if (map.has(card.oracle_id)) continue;
      // DFC：取 Planeswalker 所在面的 printed_name（如 Battle+PW DFC 取后面）
      const faceIdx = planeswalkerFaceIndex(card.type_line);
      const rawName =
        card.printed_name?.split(" // ")[faceIdx]?.trim() ??
        card.card_faces?.[faceIdx]?.printed_name;
      if (!rawName) continue;
      map.set(card.oracle_id, rawName.trim());
    }

    console.log(`  第 ${page} 页，已处理 ${data.data.length} 张，映射 ${map.size} 个 oracle_id`);
    url = data.has_more && data.next_page ? data.next_page : null;
    page++;
    if (url) await sleep(DELAY_MS);
  }

  console.log(`  共建立 ${map.size} 条中文名映射\n`);
  return map;
}

// ── 主流程 ────────────────────────────────────────────────────────────────
async function main() {
  const [enMap, zhMap] = await Promise.all([buildEnNameMap(), buildZhMap()]);

  const result = Array.from(enMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([subtype, card]) => ({
      nameEn: card.name,
      nameZh: zhMap.get(card.oracle_id) ?? "",
      subtypeEn: subtype, // Scryfall 子类型名，用作卡牌搜索关键字
    }));

  const zhCount = result.filter((r) => r.nameZh).length;
  console.log(
    `共 ${result.length} 个角色，其中 ${zhCount} 个有中文名，${result.length - zhCount} 个无中文版`
  );

  const outDir = join(process.cwd(), "scripts", "data");
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "planeswalkers.json");
  writeFileSync(outPath, JSON.stringify(result, null, 2), "utf-8");

  console.log(`\n已保存至 ${outPath}`);
  console.log("示例（前 8 条）：");
  result
    .slice(0, 8)
    .forEach((r) => console.log(`  ${r.nameEn} → ${r.nameZh || "(无中文)"}`));
}

main().catch((err) => {
  console.error("出错：", err);
  process.exit(1);
});
