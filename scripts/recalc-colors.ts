/**
 * 根据已入库卡牌重新计算所有鹏洛客的颜色，并写入数据库。
 * 规则：精确同名卡颜色优先；同名卡无颜色符号（DFC 背面）时回退到全部鹏洛客牌颜色并集；
 * 无鹏洛客类型卡时补 ["C"]（无色）。
 *
 * 运行：npm run recalc-colors
 */
import { config } from "dotenv";
config({ path: ".env.local" });
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const COLOR_ORDER = ["W", "U", "B", "R", "G"];

function colorsFromManaCost(manaCost: string): string[] {
  const seen = new Set<string>();
  for (const m of (manaCost ?? "").matchAll(/\{([WUBRG])\}/g)) seen.add(m[1]);
  for (const m of (manaCost ?? "").matchAll(/\{([WUBRG])\/[WUBRGP]\}/g)) seen.add(m[1]);
  for (const m of (manaCost ?? "").matchAll(/\{[WUBRGP]\/([WUBRG])\}/g)) seen.add(m[1]);
  return [...seen];
}

async function main() {
  const pws = await prisma.planeswalker.findMany({
    include: {
      cards: { select: { nameEn: true, manaCost: true, typeLine: true } },
    },
    orderBy: { nameEn: "asc" },
  });

  let updated = 0;
  for (const pw of pws) {
    const entries = pw.cards
      .filter((c) => c.typeLine?.includes("Planeswalker"))
      .map((c) => ({ name: c.nameEn, colors: colorsFromManaCost(c.manaCost ?? "") }));

    let colors: string[];

    const exact = entries.filter((e) => e.name === pw.nameEn);
    if (exact.length > 0) {
      const set = new Set(exact.flatMap((e) => e.colors));
      const result = COLOR_ORDER.filter((c) => set.has(c));
      if (result.length > 0) {
        colors = result;
      } else {
        // DFC 背面无法力费用 → 回退到全部鹏洛客牌颜色并集
        const allColors = new Set(entries.flatMap((e) => e.colors));
        colors = COLOR_ORDER.filter((c) => allColors.has(c));
        if (colors.length === 0) colors = ["C"];
      }
    } else {
      const allColors = new Set(entries.flatMap((e) => e.colors));
      colors = COLOR_ORDER.filter((c) => allColors.has(c));
      if (colors.length === 0) colors = ["C"];
    }

    await prisma.planeswalker.update({ where: { id: pw.id }, data: { colors } });
    console.log(`${pw.nameEn.padEnd(40)} → [${colors.join(", ")}]`);
    updated++;
  }

  console.log(`\n共更新 ${updated} 个角色`);
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
