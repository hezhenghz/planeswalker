"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import ColorDot, { colorHex, colorLabel } from "@/components/color-dot";

const ALL_COLORS = ["W", "U", "B", "R", "G", "C"];

const SORT_OPTIONS = [
  { value: "nameZh", label: "中文名" },
  { value: "nameEn", label: "英文名" },
];

type Planeswalker = {
  id: string;
  nameZh: string;
  nameEn: string;
  slug: string;
  colors: string[];
  imageUrl: string | null;
};

export default function PlaneswalkerGrid({
  planeswalkers,
}: {
  planeswalkers: Planeswalker[];
}) {
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<"nameZh" | "nameEn">("nameZh");

  const toggleColor = (color: string) => {
    setSelectedColors((prev) =>
      prev.includes(color) ? prev.filter((c) => c !== color) : [...prev, color]
    );
  };

  const filtered = planeswalkers
    .filter(
      (pw) =>
        selectedColors.length === 0 ||
        selectedColors.some((c) => pw.colors.includes(c))
    )
    .sort((a, b) => a[sortBy].localeCompare(b[sortBy], "zh-CN"));

  return (
    <div>
      {/* 筛选和排序栏 */}
      <div className="flex flex-wrap items-center gap-4 mb-6">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">颜色：</span>
          {ALL_COLORS.map((key) => (
            <button
              key={key}
              onClick={() => toggleColor(key)}
              title={colorLabel(key)}
              className={`w-5 h-5 rounded-full transition-all ${
                selectedColors.includes(key)
                  ? "ring-2 ring-offset-2 ring-foreground scale-110"
                  : "opacity-50 hover:opacity-90"
              }`}
              style={{ backgroundColor: colorHex(key) }}
            />
          ))}
          {selectedColors.length > 0 && (
            <button
              onClick={() => setSelectedColors([])}
              className="text-xs text-muted-foreground underline ml-1"
            >
              清除
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <span className="text-sm text-muted-foreground">排序：</span>
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setSortBy(opt.value as "nameZh" | "nameEn")}
              className={`text-sm px-3 py-1 rounded-md transition-colors ${
                sortBy === opt.value
                  ? "bg-foreground text-background"
                  : "hover:bg-muted"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 网格 */}
      {filtered.length === 0 ? (
        <p className="text-muted-foreground text-center py-16">
          没有符合筛选条件的鹏洛客
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {filtered.map((pw) => (
            <Link
              key={pw.id}
              href={`/planeswalker/${pw.slug}`}
              className="group block rounded-lg overflow-hidden border bg-card hover:shadow-md transition-shadow"
            >
              <div className="aspect-[3/4] relative bg-muted">
                {pw.imageUrl ? (
                  <Image
                    src={pw.imageUrl}
                    alt={pw.nameZh}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 17vw"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-sm">
                    暂无图片
                  </div>
                )}
              </div>
              <div className="p-2">
                <p className="font-medium text-sm leading-tight">{pw.nameZh}</p>
                <p className="text-xs text-muted-foreground mt-0.5 leading-tight">
                  {pw.nameEn}
                </p>
                <div className="flex gap-1 mt-1.5">
                  {pw.colors.map((c) => (
                    <ColorDot key={c} color={c} size="sm" />
                  ))}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
