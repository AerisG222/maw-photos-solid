import { defineConfig } from "vite";
import solidPlugin from "@solidjs/vite-plugin";
import tailwindcssPlugin from "@tailwindcss/vite";
import type { InlineConfig as VitestInlineConfig } from "vitest/node";

// Teach vite's config type about the vitest `test` block. Importing vitest's own
// `defineConfig` blows the type-instantiation depth against vite 8, so we augment
// the interface directly instead.
declare module "vite" {
    interface UserConfig {
        test?: VitestInlineConfig;
    }
}

export default defineConfig({
    envDir: "environments",
    plugins: [solidPlugin(), tailwindcssPlugin()],
    server: {
        host: "dev-photos.mikeandwan.us",
        port: 3000,
        https: {
            key: "/home/mmorano/maw-photos/dev/certificates/dev-photos.mikeandwan.us.pem",
            cert: "/home/mmorano/maw-photos/dev/certificates/dev-photos.mikeandwan.us.crt"
        }
    },
    build: {
        target: "esnext"
    },
    test: {
        environment: "jsdom",
        globals: true,
        isolate: false,
        setupFiles: ["src/_testing/setup.ts"],
        /*
           The Solid plugin runs solid-js and @solidjs/web through Vite, along
           with the packages it can tell are built on them. The primitives'
           helpers it cannot tell, and loaded by Node they reach @solidjs/web's
           server build: `isServer` is true there, so every one that answers
           the browser differently - breakpoints, window size - kept its server
           fallback, and every test screen was a phone.
        */
        server: { deps: { inline: [/[\\/]node_modules[\\/]@solid-primitives[\\/]/] } },
        // transforming the tree is the largest share of a run, and it is the
        // same work every time - vitest 5 will keep it between runs if asked
        fsModuleCache: true
    }
});
