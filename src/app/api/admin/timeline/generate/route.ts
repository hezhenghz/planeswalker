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

  const searchResult = await tvly.search(
    `Magic: The Gathering planeswalker ${nameEn} timeline story chronological events history`,
    { maxResults: 8, searchDepth: "advanced" }
  );

  const sourcesText = searchResult.results
    .map((r, i) => `[${i + 1}] ${r.title}\n${r.url}\n${r.content}`)
    .join("\n\n");

  const prompt = `你是一位熟悉万智牌（Magic: The Gathering）背景故事的中文编辑。
请根据以下资料，为鹏洛客「${nameEn}」（中文名：${nameZh || nameEn}）整理一份按时间顺序排列的故事时间线。

要求：
1. 每个条目包含两部分：period（时间段标签，简短，如"多明纳里亚战役"、"依夏兰探险"）和 event（该时期发生的事件，用简洁的中文描述，1-2句话）
2. 按故事发生顺序排列，从最早开始
3. 专有名词使用万智牌官方中文译名
4. 只输出 JSON 数组，格式如下，不要有任何其他内容：
[{"period":"时间段","event":"事件描述"},...]

参考资料：
${sourcesText}`;

  const message = await anthropic.messages.create({
    model: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-6",
    max_tokens: 2048,
    messages: [{ role: "user", content: prompt }],
  });

  const raw = message.content[0].type === "text" ? message.content[0].text : "[]";

  // 提取 JSON，兼容 Claude 偶尔在 ``` 代码块内输出的情况
  const jsonMatch = raw.match(/\[[\s\S]*\]/);
  let entries: { period: string; event: string }[] = [];
  try {
    entries = jsonMatch ? JSON.parse(jsonMatch[0]) : [];
  } catch {
    entries = [];
  }

  return NextResponse.json({ entries });
}
