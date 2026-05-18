import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import AdminPlaneswalkerEditor from "@/components/admin/planeswalker-editor";

export default async function AdminPlaneswalkerPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  if (slug === "new") {
    return <AdminPlaneswalkerEditor planeswalker={null} />;
  }

  const pw = await prisma.planeswalker.findUnique({
    where: { slug },
    include: {
      story: { include: { sources: true } },
      timeline: { orderBy: { sortOrder: "asc" } },
      cards: { orderBy: { nameEn: "asc" } },
    },
  });

  if (!pw) notFound();

  return <AdminPlaneswalkerEditor planeswalker={pw} />;
}
