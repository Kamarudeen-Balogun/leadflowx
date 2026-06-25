import { execSync } from "child_process";
execSync("npx prisma generate && npx prisma db push", { cwd: __dirname + "/..", stdio: "inherit" });
