"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Card = {
  id: string;
  nameZh: string | null;
  nameEn: string;
  imageUrl: string | null;
  setName: string | null;
  manaCost: string | null;
  scryfallId: string;
};

type TimelineEntry = {
  id: string;
  period: string;
  event: string;
  sortOrder: number;
};

type DraftEntry = { tempId: string; period: string; event: string };

type SourceLink = { id: string; title: string; url: string };

type Planeswalker = {
  id: string;
  nameZh: string;
  nameEn: string;
  slug: string;
  colors: string[];
  homePlane: string | null;
  gender: string | null;
  abilities: string | null;
  imageUrl: string | null;
  published: boolean;
  story: { id: string; content: string; sources: SourceLink[] } | null;
  timeline: TimelineEntry[];
  cards: Card[];
};

export default function AdminPlaneswalkerEditor({
  planeswalker,
}: {
  planeswalker: Planeswalker | null;
}) {
  const router = useRouter();
  const isNew = !planeswalker;

  const [nameZh, setNameZh] = useState(planeswalker?.nameZh ?? "");
  const [nameEn, setNameEn] = useState(planeswalker?.nameEn ?? "");
  const [storyContent, setStoryContent] = useState(planeswalker?.story?.content ?? "");
  const [timelineEntries, setTimelineEntries] = useState<DraftEntry[]>(
    (planeswalker?.timeline ?? []).map((e) => ({
      tempId: e.id,
      period: e.period,
      event: e.event,
    }))
  );

  const [saving, setSaving] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [aiStoryLoading, setAiStoryLoading] = useState(false);
  const [aiTimelineLoading, setAiTimelineLoading] = useState(false);
  const [message, setMessage] = useState("");

  // ── 基础信息 ──
  async function saveBasicInfo() {
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch(
        isNew ? "/api/admin/planeswalker" : `/api/admin/planeswalker/${planeswalker.slug}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nameZh, nameEn }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessage("基础信息已保存");
      if (isNew) router.push(`/admin/planeswalker/${data.slug}`);
    } catch (e: unknown) {
      setMessage(`保存失败：${e instanceof Error ? e.message : "未知错误"}`);
    } finally {
      setSaving(false);
    }
  }

  // ── 卡牌 ──
  async function importFromScryfall() {
    if (!nameEn) return setMessage("请先填写英文名");
    setImportLoading(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/scryfall/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nameEn, planeswalkerSlug: planeswalker?.slug }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessage(`已从 Scryfall 导入 ${data.count} 张卡牌`);
      router.refresh();
    } catch (e: unknown) {
      setMessage(`导入失败：${e instanceof Error ? e.message : "未知错误"}`);
    } finally {
      setImportLoading(false);
    }
  }

  // ── 故事 ──
  async function generateStory() {
    if (!nameEn) return setMessage("请先填写英文名");
    setAiStoryLoading(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/story/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nameEn, nameZh, planeswalkerSlug: planeswalker?.slug }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStoryContent(data.story);
      setMessage("AI 故事生成完成，请审核后保存");
    } catch (e: unknown) {
      setMessage(`生成失败：${e instanceof Error ? e.message : "未知错误"}`);
    } finally {
      setAiStoryLoading(false);
    }
  }

  async function saveStory() {
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch(`/api/admin/planeswalker/${planeswalker?.slug}/story`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: storyContent }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessage("故事已保存");
    } catch (e: unknown) {
      setMessage(`保存失败：${e instanceof Error ? e.message : "未知错误"}`);
    } finally {
      setSaving(false);
    }
  }

  // ── 时间线 ──
  async function generateTimeline() {
    if (!nameEn) return setMessage("请先填写英文名");
    setAiTimelineLoading(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/timeline/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nameEn, nameZh }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const entries: DraftEntry[] = (data.entries as { period: string; event: string }[]).map(
        (e, i) => ({ tempId: `ai_${i}_${Date.now()}`, period: e.period, event: e.event })
      );
      setTimelineEntries(entries);
      setMessage("AI 时间线生成完成，请审核后保存");
    } catch (e: unknown) {
      setMessage(`生成失败：${e instanceof Error ? e.message : "未知错误"}`);
    } finally {
      setAiTimelineLoading(false);
    }
  }

  async function saveTimeline() {
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch(`/api/admin/planeswalker/${planeswalker?.slug}/timeline`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries: timelineEntries.map(({ period, event }) => ({ period, event })) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessage(`时间线已保存（${data.count} 条）`);
      router.refresh();
    } catch (e: unknown) {
      setMessage(`保存失败：${e instanceof Error ? e.message : "未知错误"}`);
    } finally {
      setSaving(false);
    }
  }

  function updateEntry(idx: number, field: "period" | "event", value: string) {
    setTimelineEntries((prev) =>
      prev.map((e, i) => (i === idx ? { ...e, [field]: value } : e))
    );
  }

  function moveEntry(idx: number, dir: -1 | 1) {
    setTimelineEntries((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }

  function deleteEntry(idx: number) {
    setTimelineEntries((prev) => prev.filter((_, i) => i !== idx));
  }

  function addEntry() {
    setTimelineEntries((prev) => [
      ...prev,
      { tempId: `new_${Date.now()}`, period: "", event: "" },
    ]);
  }

  // ── 发布 ──
  async function togglePublish() {
    try {
      const res = await fetch(`/api/admin/planeswalker/${planeswalker?.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ published: !planeswalker?.published }),
      });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      setMessage("操作失败");
    }
  }

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">
          {isNew ? "添加鹏洛客" : `编辑：${planeswalker.nameZh || planeswalker.nameEn}`}
        </h1>
        {!isNew && (
          <div className="flex items-center gap-3">
            <Badge variant={planeswalker.published ? "default" : "secondary"}>
              {planeswalker.published ? "已发布" : "草稿"}
            </Badge>
            <Button variant="outline" size="sm" onClick={togglePublish}>
              {planeswalker.published ? "下架" : "发布"}
            </Button>
          </div>
        )}
      </div>

      {message && (
        <p className="text-sm mb-4 px-3 py-2 rounded bg-muted">{message}</p>
      )}

      <Tabs defaultValue="basic">
        <TabsList>
          <TabsTrigger value="basic">基础信息</TabsTrigger>
          <TabsTrigger value="cards" disabled={isNew}>卡牌（{planeswalker?.cards.length ?? 0}）</TabsTrigger>
          <TabsTrigger value="timeline" disabled={isNew}>时间线（{timelineEntries.length}）</TabsTrigger>
          <TabsTrigger value="story" disabled={isNew}>故事</TabsTrigger>
        </TabsList>

        {/* 基础信息 */}
        <TabsContent value="basic" className="mt-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>中文名</Label>
              <Input value={nameZh} onChange={(e) => setNameZh(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>英文名</Label>
              <Input value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">颜色将在 Scryfall 导入卡牌后自动写入。</p>
          <Button onClick={saveBasicInfo} disabled={saving}>
            {saving ? "保存中..." : "保存基础信息"}
          </Button>
        </TabsContent>

        {/* 卡牌 */}
        <TabsContent value="cards" className="mt-6">
          <div className="mb-4 flex items-center gap-3">
            <Button onClick={importFromScryfall} disabled={importLoading} variant="outline">
              {importLoading ? "导入中..." : "从 Scryfall 导入卡牌"}
            </Button>
            <span className="text-sm text-muted-foreground">
              将自动搜索「{nameEn}」的所有相关卡牌
            </span>
          </div>
          <Separator className="mb-4" />
          {planeswalker && planeswalker.cards.length > 0 ? (
            <div className="space-y-2">
              {planeswalker.cards.map((card) => (
                <div key={card.id} className="flex items-center gap-3 p-2 rounded border text-sm">
                  <span className="font-medium">{card.nameEn}</span>
                  {card.nameZh && <span className="text-muted-foreground">{card.nameZh}</span>}
                  {card.setName && (
                    <span className="text-muted-foreground text-xs ml-auto">{card.setName}</span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">暂无卡牌，点击上方按钮从 Scryfall 导入。</p>
          )}
        </TabsContent>

        {/* 时间线 */}
        <TabsContent value="timeline" className="mt-6 space-y-4">
          <div className="flex gap-3 items-center">
            <Button onClick={generateTimeline} disabled={aiTimelineLoading} variant="outline">
              {aiTimelineLoading ? "AI 生成中..." : "AI 生成时间线"}
            </Button>
            <span className="text-sm text-muted-foreground">
              生成后可手动编辑每一条，再点保存
            </span>
          </div>
          <Separator />

          {timelineEntries.length === 0 ? (
            <p className="text-muted-foreground text-sm">暂无条目，点击 AI 生成或手动添加。</p>
          ) : (
            <div className="space-y-3">
              {timelineEntries.map((entry, idx) => (
                <div key={entry.tempId} className="flex gap-2 items-start rounded border p-3">
                  <div className="flex flex-col gap-1 flex-1 min-w-0">
                    <Input
                      value={entry.period}
                      onChange={(e) => updateEntry(idx, "period", e.target.value)}
                      placeholder="时间段（如：多明纳里亚战役）"
                      className="text-xs h-7"
                    />
                    <Input
                      value={entry.event}
                      onChange={(e) => updateEntry(idx, "event", e.target.value)}
                      placeholder="事件描述"
                      className="text-sm"
                    />
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      onClick={() => moveEntry(idx, -1)}
                      disabled={idx === 0}
                      className="px-2 py-0.5 text-xs rounded border hover:bg-muted disabled:opacity-30"
                    >↑</button>
                    <button
                      onClick={() => moveEntry(idx, 1)}
                      disabled={idx === timelineEntries.length - 1}
                      className="px-2 py-0.5 text-xs rounded border hover:bg-muted disabled:opacity-30"
                    >↓</button>
                    <button
                      onClick={() => deleteEntry(idx)}
                      className="px-2 py-0.5 text-xs rounded border hover:bg-destructive/10 text-destructive"
                    >×</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            onClick={addEntry}
            className="text-sm text-muted-foreground hover:text-foreground underline"
          >
            + 添加条目
          </button>

          <div>
            <Button onClick={saveTimeline} disabled={saving || !planeswalker?.slug}>
              {saving ? "保存中..." : "保存时间线"}
            </Button>
          </div>
        </TabsContent>

        {/* 故事 */}
        <TabsContent value="story" className="mt-6 space-y-4">
          <div className="flex gap-3">
            <Button onClick={generateStory} disabled={aiStoryLoading} variant="outline">
              {aiStoryLoading ? "AI 生成中..." : "AI 生成故事"}
            </Button>
            <span className="text-sm text-muted-foreground self-center">
              将搜索网络资料并用 Claude 生成中文故事草稿
            </span>
          </div>
          <Separator />
          <div className="space-y-1">
            <Label>故事内容（Markdown）</Label>
            <textarea
              value={storyContent}
              onChange={(e) => setStoryContent(e.target.value)}
              className="w-full min-h-[400px] rounded-md border bg-background px-3 py-2 text-sm font-mono resize-y focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="在此编辑故事内容..."
            />
          </div>
          <Button onClick={saveStory} disabled={saving || !planeswalker?.slug}>
            {saving ? "保存中..." : "保存故事"}
          </Button>
        </TabsContent>
      </Tabs>
    </div>
  );
}
