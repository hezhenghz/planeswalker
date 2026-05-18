"use client";

import Image from "next/image";

type Card = {
  id: string;
  nameZh: string | null;
  nameEn: string;
  imageUrl: string | null;
  setName: string | null;
  manaCost: string | null;
};

export default function CardList({ cards }: { cards: Card[] }) {
  if (cards.length === 0) {
    return <p className="text-muted-foreground">暂无卡牌数据。</p>;
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      {cards.map((card) => (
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
              <p className="text-xs text-muted-foreground mt-1 truncate">
                {card.setName}
              </p>
            )}
            {card.manaCost && (
              <p className="text-xs text-muted-foreground">{card.manaCost}</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
