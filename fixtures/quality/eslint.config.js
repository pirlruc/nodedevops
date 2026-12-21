import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["coverage/**", "eslint.config.js"] },
  ...tseslint.configs.strict,
  { rules: { complexity: ["error", 8] } },
);
