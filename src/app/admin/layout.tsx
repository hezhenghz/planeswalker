import { redirect } from "next/navigation";
import { auth } from "@/auth";
import Link from "next/link";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.isAdmin) redirect("/login");

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b bg-card px-6 py-3 flex items-center gap-6">
        <span className="font-semibold">鹏洛客 · 管理后台</span>
        <nav className="flex gap-4 text-sm text-muted-foreground">
          <Link href="/admin" className="hover:text-foreground transition-colors">
            鹏洛客列表
          </Link>
        </nav>
        <Link href="/" className="ml-auto text-sm text-muted-foreground hover:text-foreground">
          查看前台 →
        </Link>
      </header>
      <div className="flex-1 container mx-auto px-4 py-8">{children}</div>
    </div>
  );
}
