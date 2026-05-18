import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ slug: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const session = await auth();
  if (!session?.user?.isAdmin)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { slug } = await params;
  const body = await req.json();

  const pw = await prisma.planeswalker.update({
    where: { slug },
    data: {
      ...(body.nameZh !== undefined && { nameZh: body.nameZh }),
      ...(body.nameEn !== undefined && { nameEn: body.nameEn }),
      ...(body.homePlane !== undefined && { homePlane: body.homePlane }),
      ...(body.gender !== undefined && { gender: body.gender }),
      ...(body.abilities !== undefined && { abilities: body.abilities }),
      ...(body.colors !== undefined && { colors: body.colors }),
      ...(body.imageUrl !== undefined && { imageUrl: body.imageUrl }),
      ...(body.published !== undefined && { published: body.published }),
    },
  });

  return NextResponse.json({ slug: pw.slug });
}
