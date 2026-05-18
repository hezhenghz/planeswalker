import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PlaneswalkerRow = {
  id: string;
  nameZh: string;
  nameEn: string;
  slug: string;
  colors: string[];
  published: boolean;
  _count: { cards: number };
};

export default async function AdminHomePage() {
  const planeswalkers: PlaneswalkerRow[] = await prisma.planeswalker.findMany({
    orderBy: { nameEn: "asc" },
    include: { _count: { select: { cards: true } } },
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">鹏洛客列表</h1>
        <Link href="/admin/planeswalker/new" className={buttonVariants()}>
          添加鹏洛客
        </Link>
      </div>

      <div className="border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted">
            <tr>
              <th className="text-left px-4 py-3 font-medium">中文名</th>
              <th className="text-left px-4 py-3 font-medium">英文名</th>
              <th className="text-left px-4 py-3 font-medium">颜色</th>
              <th className="text-left px-4 py-3 font-medium">卡牌</th>
              <th className="text-left px-4 py-3 font-medium">状态</th>
              <th className="text-left px-4 py-3 font-medium">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {planeswalkers.map((pw) => (
              <tr key={pw.id} className="hover:bg-muted/50">
                <td className="px-4 py-3 font-medium">{pw.nameZh || "—"}</td>
                <td className="px-4 py-3 text-muted-foreground">{pw.nameEn}</td>
                <td className="px-4 py-3">{pw.colors.join(", ") || "—"}</td>
                <td className="px-4 py-3">{pw._count.cards}</td>
                <td className="px-4 py-3">
                  <Badge variant={pw.published ? "default" : "secondary"}>
                    {pw.published ? "已发布" : "草稿"}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/admin/planeswalker/${pw.slug}`}
                    className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
                  >
                    编辑
                  </Link>
                </td>
              </tr>
            ))}
            {planeswalkers.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                  暂无鹏洛客，点击右上角"添加鹏洛客"开始
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
