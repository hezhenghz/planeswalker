import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

function toSlug(nameEn: string) {
  return nameEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.isAdmin)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { nameZh, nameEn, homePlane, gender, abilities, colors } = await req.json();
  if (!nameEn) return NextResponse.json({ error: "英文名必填" }, { status: 400 });

  const slug = toSlug(nameEn);

  const pw = await prisma.planeswalker.create({
    data: { nameZh, nameEn, slug, homePlane, gender, abilities, colors },
  });

  return NextResponse.json({ slug: pw.slug });
}
