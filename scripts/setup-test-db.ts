import "dotenv/config";
import { execFileSync } from "node:child_process";

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  "mysql://duka:duka@127.0.0.1:3307/duka_test";

console.log(`Préparation de la base de test : ${testDatabaseUrl.replace(/:[^:@/]+@/, ":***@")}`);

execFileSync(
  "npx",
  ["prisma", "db", "push", "--skip-generate", "--accept-data-loss"],
  {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: testDatabaseUrl },
  },
);
