import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import Anthropic from "@anthropic-ai/sdk";
import { tavily } from "@tavily/core";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
  baseURL: process.env.ANTHROPIC_BASE_URL,
});
const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY });

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.isAdmin)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { nameEn, nameZh } = await req.json();
  if (!nameEn)
    return NextResponse.json({ error: "缺少英文名" }, { status: 400 });

  // 用 Tavily 搜索鹏洛客相关资料
  const searchResult = await tvly.search(
    `Magic: The Gathering planeswalker ${nameEn} lore story background history`,
    { maxResults: 8, searchDepth: "advanced" }
  );

  const sourcesText = searchResult.results
    .map((r, i) => `[${i + 1}] ${r.title}\n${r.url}\n${r.content}`)
    .join("\n\n");

  const sources = searchResult.results.map((r) => ({
    title: r.title,
    url: r.url,
  }));

  const prompt = `你是一位熟悉万智牌（Magic: The Gathering）背景故事的中文编辑。
请根据以下搜索到的英文资料，为鹏洛客「${nameEn}」（中文名：${nameZh || nameEn}）撰写一篇完整的中文介绍。

要求：
1. 使用流畅的中文写作，专有名词（位面名、人物名）使用万智牌官方中文译名
2. 内容包含：人物背景、能力觉醒、主要经历、性格特点
3. 使用 Markdown 格式，用 ## 分节
4. 长度约 800-1200 字
5. 不要编造资料中没有的情节

参考资料：
${sourcesText}

请直接输出 Markdown 正文，不要有额外说明。`;

  const message = await anthropic.messages.create({
    model: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-6",
    max_tokens: 2048,
    messages: [{ role: "user", content: prompt }],
  });

  const story =
    message.content[0].type === "text" ? message.content[0].text : "";

  return NextResponse.json({ story, sources });
}
