"use client";

import { useState } from "react";
import Image from "next/image";

const CATEGORY_ORDER = ["全部", "鹏洛客", "生物", "瞬间", "法术", "结界", "神器", "土地", "其他"];

type Card = {
  id: string;
  nameZh: string | null;
  nameEn: string;
  imageUrl: string | null;
  setName: string | null;
  manaCost: string | null;
  category: string | null;
  releasedAt: string | null;
  promo: boolean;
};

export default function CardList({ cards }: { cards: Card[] }) {
  const [activeCategory, setActiveCategory] = useState("全部");
  const [hideduplicates, setHideDuplicates] = useState(false);

  if (cards.length === 0) {
    return <p className="text-muted-foreground">暂无卡牌数据。</p>;
  }

  // 有数据的分类（保持顺序）
  const availableCategories = CATEGORY_ORDER.filter(
    (c) => c === "全部" || cards.some((card) => card.category === c)
  );

  // 按分类筛选
  const filtered =
    activeCategory === "全部"
      ? cards
      : cards.filter((c) => c.category === activeCategory);

  // 按卡名去重：非 Promo 优先，同类型内取发布日期最早的版本
  const displayed = hideduplicates
    ? (() => {
        const sorted = [...filtered].sort((a, b) => {
          const promoA = a.promo ? 1 : 0;
          const promoB = b.promo ? 1 : 0;
          if (promoA !== promoB) return promoA - promoB;
          return (a.releasedAt ?? "9999").localeCompare(b.releasedAt ?? "9999");
        });
        const seen = new Set<string>();
        return sorted.filter((card) => {
          if (seen.has(card.nameEn)) return false;
          seen.add(card.nameEn);
          return true;
        });
      })()
    : filtered;

  return (
    <div>
      {/* 分类 Tab */}
      <div className="flex flex-wrap gap-1 mb-4">
        {availableCategories.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-3 py-1 rounded-full text-sm transition-colors border ${
              activeCategory === cat
                ? "bg-foreground text-background border-foreground"
                : "bg-background hover:bg-muted border-border"
            }`}
          >
            {cat}
            {cat !== "全部" && (
              <span className="ml-1 text-xs opacity-60">
                {cards.filter((c) => c.category === cat).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* 隐藏同名开关 */}
      <div className="flex items-center gap-2 mb-4 text-sm">
        <button
          onClick={() => setHideDuplicates((v) => !v)}
          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
            hideduplicates ? "bg-foreground" : "bg-muted"
          }`}
        >
          <span
            className={`inline-block h-3 w-3 rounded-full bg-background shadow transition-transform ${
              hideduplicates ? "translate-x-5" : "translate-x-1"
            }`}
          />
        </button>
        <span className="text-muted-foreground">
          隐藏同名牌，只显示最早版本
          {hideduplicates && (
            <span className="ml-1 text-foreground font-medium">
              （显示 {displayed.length} / {filtered.length} 张）
            </span>
          )}
        </span>
      </div>

      {/* 卡牌网格 */}
      {displayed.length === 0 ? (
        <p className="text-muted-foreground text-sm">该分类下暂无卡牌。</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
          {displayed.map((card) => (
            <div key={card.id} className="rounded-lg overflow-hidden border bg-card">
              <div className="aspect-[5/7] relative bg-muted">
                {card.imageUrl ? (
                  <Image
                    src={card.imageUrl}
                    alt={card.nameEn}
                    fill
                    className="object-cover"
                    sizes="(max-width: 640px) 50vw, 20vw"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-xs">
                    暂无图片
                  </div>
                )}
              </div>
              <div className="p-2">
                {card.nameZh && (
                  <p className="text-xs font-medium leading-tight">{card.nameZh}</p>
                )}
                <p className="text-xs text-muted-foreground leading-tight mt-0.5">
                  {card.nameEn}
                </p>
                {card.setName && (
                  <p className="text-xs text-muted-foreground mt-1 truncate">{card.setName}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
