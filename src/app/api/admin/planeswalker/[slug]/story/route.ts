import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ slug: string }> };

export async function PUT(req: NextRequest, { params }: Params) {
  const session = await auth();
  if (!session?.user?.isAdmin)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { slug } = await params;
  const { content, sources } = await req.json();

  const pw = await prisma.planeswalker.findUnique({ where: { slug } });
  if (!pw) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const story = await prisma.story.upsert({
    where: { planeswalkerEn: pw.nameEn },
    create: { planeswalkerEn: pw.nameEn, content },
    update: { content },
  });

  if (sources?.length) {
    await prisma.sourceLink.deleteMany({ where: { storyId: story.id } });
    await prisma.sourceLink.createMany({
      data: sources.map((s: { title: string; url: string }) => ({
        title: s.title,
        url: s.url,
        storyId: story.id,
      })),
    });
  }

  return NextResponse.json({ ok: true });
}
