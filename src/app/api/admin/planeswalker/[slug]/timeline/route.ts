import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ slug: string }> };

export async function PUT(req: NextRequest, { params }: Params) {
  const session = await auth();
  if (!session?.user?.isAdmin)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { slug } = await params;
  const { entries } = await req.json() as {
    entries: { period: string; event: string }[];
  };

  const pw = await prisma.planeswalker.findUnique({ where: { slug } });
  if (!pw) return NextResponse.json({ error: "鹏洛客不存在" }, { status: 404 });

  await prisma.timelineEntry.deleteMany({ where: { planeswalkerEn: pw.nameEn } });

  if (entries.length > 0) {
    await prisma.timelineEntry.createMany({
      data: entries.map((e, i) => ({
        period: e.period,
        event: e.event,
        sortOrder: i,
        planeswalkerEn: pw.nameEn,
      })),
    });
  }

  return NextResponse.json({ count: entries.length });
}
