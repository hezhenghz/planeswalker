import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
async function main() {
  const cards = await prisma.card.findMany({
    where: { nameEn: "Jace, Vryn's Prodigy" },
    select: { scryfallId: true, setName: true, releasedAt: true },
    orderBy: { releasedAt: "asc" },
  });
  console.log(JSON.stringify(cards, null, 2));
  console.log("total:", cards.length);
}
main().finally(() => prisma.$disconnect());
