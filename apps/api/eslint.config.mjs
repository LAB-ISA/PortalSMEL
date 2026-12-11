// @ts-check
import eslint from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

/**
 * Lint da API: as regras recomendadas do ESLint e do typescript-eslint (sem as que exigem checagem de tipos, que o
 * `tsc` já faz no CI). Variável sem uso pode começar com `_` quando é de propósito (parâmetro de interface, por exemplo).
 */
export default defineConfig([
  globalIgnores(["dist/**", "coverage/**", "storage*/**", "node_modules/**"]),
  eslint.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
    },
  },
  {
    // Nos testes, os mocks do Prisma e dos serviços são tipados como `any` de propósito.
    files: ["**/*.spec.ts"],
    rules: { "@typescript-eslint/no-explicit-any": "off" },
  },
]);
