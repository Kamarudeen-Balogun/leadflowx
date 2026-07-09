import next from "eslint-config-next";

export default [
  ...next,
  {
    ignores: ["dist/", ".next/", "out/", "prisma/", "scripts/", "supabase/"],
  },
];