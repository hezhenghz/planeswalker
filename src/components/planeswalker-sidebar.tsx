"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";

type PwSummary = { nameZh: string; slug: string };

const HISTORY_KEY = "pw_recent";
const MAX_STORE = 10;
const MAX_SHOW = 5;

export default function PlaneswalkerSidebar({
  currentSlug,
  allPws,
}: {
  currentSlug: string;
  allPws: PwSummary[];
}) {
  const { data: session } = useSession();
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]") as string[];
    const updated = [currentSlug, ...stored.filter((s) => s !== currentSlug)].slice(0, MAX_STORE);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    setRecent(updated.filter((s) => s !== currentSlug).slice(0, MAX_SHOW));
  }, [currentSlug]);

  const slugMap = new Map(allPws.map((pw) => [pw.slug, pw]));
  const recentPws = recent.map((s) => slugMap.get(s)).filter(Boolean) as PwSummary[];
  const others = allPws.filter((pw) => pw.slug !== currentSlug);

  return (
    <aside className="hidden md:flex w-52 shrink-0 flex-col sticky top-0 h-screen border-r">
      <div className="shrink-0 px-3 pt-3">
        <Link
          href="/"
          className="flex items-center gap-1 px-2 py-1.5 rounded text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          ← 回首页
        </Link>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2 space-y-1">
        {recentPws.length > 0 && (
          <>
            <p className="px-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mt-1 mb-0.5">
              近期浏览
            </p>
            {recentPws.map((pw) => (
              <Link
                key={pw.slug}
                href={`/planeswalker/${pw.slug}`}
                className="block px-2 py-1 rounded text-sm hover:bg-muted truncate transition-colors"
              >
                {pw.nameZh}
              </Link>
            ))}
            <div className="border-t my-2" />
          </>
        )}

        <p className="px-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">
          角色列表
        </p>
        {others.map((pw) => (
          <Link
            key={pw.slug}
            href={`/planeswalker/${pw.slug}`}
            className="block px-2 py-1 rounded text-sm hover:bg-muted truncate transition-colors"
          >
            {pw.nameZh}
          </Link>
        ))}
      </div>

      <div className="shrink-0 border-t px-3 py-3">
        {session ? (
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-foreground text-background flex items-center justify-center text-sm font-semibold shrink-0">
              {session.user?.email?.[0].toUpperCase()}
            </div>
            <p className="flex-1 text-xs truncate min-w-0">{session.user?.email}</p>
            <button
              onClick={() => signOut({ callbackUrl: "/" })}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors shrink-0"
            >
              退出
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            className="flex items-center gap-2 px-2 py-2 rounded hover:bg-muted transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-muted border flex items-center justify-center shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/>
              </svg>
            </div>
            <span className="text-sm text-muted-foreground">登录</span>
          </Link>
        )}
      </div>
    </aside>
  );
}
