import next from "eslint-config-next";

export default [
  ...next,
  {
    ignores: ["dist/", ".next/", "out/", "prisma/", "scripts/", "supabase/"],
  },
  {
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/exhaustive-deps": "warn",
      "react-hooks/purity": "warn",
    },
  },
];