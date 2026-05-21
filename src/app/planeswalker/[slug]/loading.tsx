export default function Loading() {
  return (
    <div className="flex min-h-screen animate-pulse">
      {/* 侧边栏骨架 */}
      <aside className="hidden md:flex w-52 shrink-0 border-r p-3 flex-col gap-2">
        <div className="h-7 bg-muted rounded mb-3" />
        <div className="h-2.5 bg-muted rounded w-16 mb-1" />
        <div className="h-6 bg-muted rounded" />
        <div className="h-6 bg-muted rounded w-4/5" />
        <div className="border-t my-2" />
        <div className="h-2.5 bg-muted rounded w-16 mb-1" />
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="h-6 bg-muted rounded" style={{ width: `${70 + (i % 3) * 10}%` }} />
        ))}
      </aside>

      {/* 主内容骨架 */}
      <main className="flex-1 min-w-0 px-6 py-8 max-w-4xl">
        <div className="flex flex-col sm:flex-row gap-6 mb-8">
          {/* 封面图 */}
          <div className="w-full sm:w-48 shrink-0">
            <div className="aspect-[3/4] bg-muted rounded-lg" />
          </div>
          {/* 基本信息 */}
          <div className="flex-1 space-y-3 pt-1">
            <div className="h-8 bg-muted rounded w-2/5" />
            <div className="h-5 bg-muted rounded w-1/3" />
            <div className="flex gap-1.5 py-1">
              <div className="w-3.5 h-3.5 bg-muted rounded-full" />
              <div className="w-3.5 h-3.5 bg-muted rounded-full" />
            </div>
            <div className="h-px bg-muted" />
            <div className="h-4 bg-muted rounded w-1/4" />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          <div className="h-9 bg-muted rounded w-14" />
          <div className="h-9 bg-muted rounded w-20" />
          <div className="h-9 bg-muted rounded w-28" />
        </div>

        {/* 内容行 */}
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-4 bg-muted rounded" style={{ width: `${60 + (i % 5) * 8}%` }} />
          ))}
        </div>
      </main>
    </div>
  );
}
