import { config } from "dotenv";
config({ path: ".env.local" });
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const r1 = await prisma.cardOwnership.deleteMany();
  const r2 = await prisma.sourceLink.deleteMany();
  const r3 = await prisma.story.deleteMany();
  const r4 = await prisma.timelineEntry.deleteMany();
  const r5 = await prisma.card.deleteMany();
  const r6 = await prisma.planeswalker.deleteMany();
  console.log(
    `已清空：CardOwnership ${r1.count} | SourceLink ${r2.count} | Story ${r3.count} | TimelineEntry ${r4.count} | Card ${r5.count} | Planeswalker ${r6.count}`
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
