"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";

const COLOR_LABELS: Record<string, { label: string; bg: string }> = {
  W: { label: "白", bg: "bg-yellow-50 text-yellow-800 border-yellow-200" },
  U: { label: "蓝", bg: "bg-blue-100 text-blue-800 border-blue-200" },
  B: { label: "黑", bg: "bg-gray-800 text-gray-100 border-gray-600" },
  R: { label: "红", bg: "bg-red-100 text-red-800 border-red-200" },
  G: { label: "绿", bg: "bg-green-100 text-green-800 border-green-200" },
  C: { label: "无色", bg: "bg-gray-100 text-gray-600 border-gray-300" },
};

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
          {Object.entries(COLOR_LABELS).map(([key, { label, bg }]) => (
            <button
              key={key}
              onClick={() => toggleColor(key)}
              className={`px-3 py-1 rounded-full text-xs border font-medium transition-opacity ${bg} ${
                selectedColors.includes(key) ? "opacity-100 ring-2 ring-offset-1 ring-current" : "opacity-60 hover:opacity-90"
              }`}
            >
              {label}
            </button>
          ))}
          {selectedColors.length > 0 && (
            <button
              onClick={() => setSelectedColors([])}
              className="text-xs text-muted-foreground underline"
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
                <div className="flex flex-wrap gap-0.5 mt-1">
                  {pw.colors.map((c) => (
                    <Badge
                      key={c}
                      variant="outline"
                      className={`text-[10px] px-1 py-0 ${COLOR_LABELS[c]?.bg ?? ""}`}
                    >
                      {COLOR_LABELS[c]?.label ?? c}
                    </Badge>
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
