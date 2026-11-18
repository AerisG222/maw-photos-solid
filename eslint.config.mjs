import eslint from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import solidPlugin from "eslint-plugin-solid";
import solidV2Strict from "eslint-plugin-solid/configs/v2-strict";
import pluginQuery from "@tanstack/eslint-plugin-query";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
    [
        globalIgnores([
            "**/dist/",
            "**/node_modules/",
            "**/*.mjs",
            "deploy/",
            "public/",
            "**/.venv/"
        ])
    ],
    eslint.configs.recommended,
    tseslint.configs.recommendedTypeChecked,
    tseslint.configs.stylisticTypeChecked,
    {
        files: ["**/*.js", "**/*.ts", "**/*.tsx"],

        plugins: {
            ["@typescript-eslint"]: tseslint.plugin,
            "@tanstack/query": pluginQuery,
            solid: solidPlugin
        },

        languageOptions: {
            globals: {
                ...globals.browser,
                google: "readonly"
            },

            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname
            },

            ecmaVersion: "latest",
            sourceType: "module"
        },

        // tells the version-aware solid rules this is Solid 2
        settings: solidV2Strict.settings,

        rules: {
            // exhaustive-deps assumes React's re-render model. Solid provider bodies run once,
            // so the fetch closures referenced by queryFn are stable and never go stale, yet the
            // rule flags them on every well-formed query. Disabled; keeping the varying values in
            // each queryKey (e.g. the media id / year) is enforced by convention and code review.
            "@tanstack/query/exhaustive-deps": "off",
            /*
               TanStack Router redirects by throwing what `redirect()` returns -
               a Response, not an Error - from a route's `beforeLoad` or loader.
               That is the documented way, not a mistake, so it is allowed here
               rather than excused at every one.
            */
            "@typescript-eslint/only-throw-error": [
                "error",
                {
                    allow: [{ from: "package", package: "@tanstack/router-core", name: "Redirect" }]
                }
            ],
            /*
               Solid 2, at the plugin's strictest - see docs/solid2-migration-plan.md.
               It also replaces the core `no-unassigned-vars` with its own, which
               knows that `ref={el}` assigns `el`.
            */
            ...solidV2Strict.rules,
            // told that TypeScript resolves the names, so it does not second-guess imports it cannot see
            "solid/jsx-no-undef": ["error", { typescriptEnabled: true }],

            // Solid types custom `use:` directives via `declare module "solid-js" { namespace JSX ... }`,
            // which is the required pattern, not a code smell.
            "@typescript-eslint/no-namespace": ["error", { allowDeclarations: true }],

            // Async handlers on JSX attributes (onClick, onSave, ...) are idiomatic in Solid and
            // safe to fire-and-forget; still flag promise-returning fns passed as plain arguments.
            "@typescript-eslint/no-misused-promises": [
                "error",
                { checksVoidReturn: { attributes: false } }
            ],

            /*
               One icon vocabulary: `ic--round-*`. The app previously drew from six
               (mdi, plus ic's round / outline / baseline / sharp / bare variants), which
               is why the same action could carry two different glyphs depending on the
               view you happened to be in. Catch a seventh before it lands.
            */
            "no-restricted-syntax": [
                "error",
                {
                    selector: "Literal[value=/icon-\\[(?!ic--round-)/]",
                    message:
                        "Use an `ic--round-*` icon. The app draws from one icon family; see docs/ui-redesign-plan.md section 6."
                },
                {
                    selector: "TemplateElement[value.raw=/icon-\\[(?!ic--round-)/]",
                    message:
                        "Use an `ic--round-*` icon. The app draws from one icon family; see docs/ui-redesign-plan.md section 6."
                }
            ],

            // Note: you must disable the base rule as it can report incorrect errors
            "no-unused-vars": "off",
            "@typescript-eslint/no-unused-vars": [
                "error",
                {
                    argsIgnorePattern: "^_",
                    varsIgnorePattern: "^_",
                    caughtErrorsIgnorePattern: "^_"
                }
            ]
        }
    },
    {
        // Testing Library queries are pre-bound, so destructuring them off `render()`
        // does not risk an unbound `this`.
        files: ["**/*.test.ts", "**/*.test.tsx"],
        rules: {
            "@typescript-eslint/unbound-method": "off"
        }
    }
);
