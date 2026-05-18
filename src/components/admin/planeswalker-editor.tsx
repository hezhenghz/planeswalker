"use client";

// 管理后台鹏洛客编辑器
// 分步流程：基础信息 → Scryfall 导入卡牌 → AI 生成故事 → 编辑审核 → 发布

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
  const [homePlane, setHomePlane] = useState(planeswalker?.homePlane ?? "");
  const [gender, setGender] = useState(planeswalker?.gender ?? "");
  const [abilities, setAbilities] = useState(planeswalker?.abilities ?? "");
  const [colors, setColors] = useState<string[]>(planeswalker?.colors ?? []);
  const [storyContent, setStoryContent] = useState(
    planeswalker?.story?.content ?? ""
  );

  const [saving, setSaving] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [message, setMessage] = useState("");

  const colorOptions = ["W", "U", "B", "R", "G", "C"];
  const colorLabels: Record<string, string> = {
    W: "白", U: "蓝", B: "黑", R: "红", G: "绿", C: "无色",
  };

  const toggleColor = (c: string) =>
    setColors((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
    );

  async function saveBasicInfo() {
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch(
        isNew
          ? "/api/admin/planeswalker"
          : `/api/admin/planeswalker/${planeswalker.slug}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nameZh, nameEn, homePlane, gender, abilities, colors }),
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

  async function generateStory() {
    if (!nameEn) return setMessage("请先填写英文名");
    setAiLoading(true);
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
      setAiLoading(false);
    }
  }

  async function saveStory() {
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch(
        `/api/admin/planeswalker/${planeswalker?.slug}/story`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: storyContent }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessage("故事已保存");
    } catch (e: unknown) {
      setMessage(`保存失败：${e instanceof Error ? e.message : "未知错误"}`);
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish() {
    try {
      const res = await fetch(
        `/api/admin/planeswalker/${planeswalker?.slug}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ published: !planeswalker?.published }),
        }
      );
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
            <Button
              variant="outline"
              size="sm"
              onClick={togglePublish}
            >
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
            <div className="space-y-1">
              <Label>家乡位面</Label>
              <Input value={homePlane} onChange={(e) => setHomePlane(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>性别</Label>
              <Input value={gender} onChange={(e) => setGender(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>能力特点</Label>
            <Input value={abilities} onChange={(e) => setAbilities(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>颜色</Label>
            <div className="flex gap-2">
              {colorOptions.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggleColor(c)}
                  className={`px-3 py-1 rounded border text-sm transition-colors ${
                    colors.includes(c)
                      ? "bg-foreground text-background"
                      : "bg-background hover:bg-muted"
                  }`}
                >
                  {colorLabels[c]}
                </button>
              ))}
            </div>
          </div>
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
                <div
                  key={card.id}
                  className="flex items-center gap-3 p-2 rounded border text-sm"
                >
                  <span className="font-medium">{card.nameEn}</span>
                  {card.nameZh && (
                    <span className="text-muted-foreground">{card.nameZh}</span>
                  )}
                  {card.setName && (
                    <span className="text-muted-foreground text-xs ml-auto">
                      {card.setName}
                    </span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">暂无卡牌，点击上方按钮从 Scryfall 导入。</p>
          )}
        </TabsContent>

        {/* 故事 */}
        <TabsContent value="story" className="mt-6 space-y-4">
          <div className="flex gap-3">
            <Button onClick={generateStory} disabled={aiLoading} variant="outline">
              {aiLoading ? "AI 生成中..." : "AI 生成故事"}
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
