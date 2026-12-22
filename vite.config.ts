import { defineConfig } from "vite";
import solidPlugin from "@solidjs/vite-plugin";
import tailwindcssPlugin from "@tailwindcss/vite";
import type { InlineConfig as VitestInlineConfig } from "vitest/node";
import { configDefaults } from "vitest/config";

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
    plugins: [
        solidPlugin({
            /*
               Off unless profiling. On by default under `vite dev`, they record
               every component and effect for the Performance panel, and a grid
               of a hundred tiles spent most of its time in them: opening the
               random stack blocked the page for 800ms at a time, so a click to
               another section waited a second. Set to true to profile; they
               never reach a build either way.
            */
            performanceTracks: false
        }),
        tailwindcssPlugin()
    ],
    server: {
        host: "dev-photos.mikeandwan.us",
        port: 3000,
        https: {
            key: "/home/mmorano/maw-photos/dev/certificates/dev-photos.mikeandwan.us.pem",
            cert: "/home/mmorano/maw-photos/dev/certificates/dev-photos.mikeandwan.us.crt"
        }
    },
    build: {
        target: "esnext",
        rolldownOptions: {
            output: {
                /*
                   The libraries every visit starts with, in files of their own.
                   A release usually changes only the app's code, and a file is
                   named by its contents, so these stay in the browser's cache
                   from one release to the next.

                   `$initial` is what keeps this to those: a library only some
                   pages load - Highcharts - stays with the pages that load it.
                */
                codeSplitting: {
                    groups: [
                        {
                            name: "auth0",
                            test: /[\\/]node_modules[\\/]@auth0[\\/]/,
                            tags: ["$initial"],
                            priority: 2
                        },
                        {
                            name: "vendor",
                            test: /[\\/]node_modules[\\/].*\.[cm]?[jt]sx?$/,
                            tags: ["$initial"],
                            priority: 1
                        }
                    ]
                }
            }
        }
    },
    test: {
        environment: "jsdom",
        globals: true,
        setupFiles: ["src/_testing/setup.ts"],
        /*
           Files share a worker's modules, which halves a run - except where a
           file mocks a module, the app's or a package's. Shared, an earlier file has
           usually loaded the real one already, the mock never reaches it, and
           the test runs against the real thing: the AuthContext test signed in
           through the real Auth0 client, which never answers in jsdom, and
           failed about one run in twelve depending on which files ran before
           it. Such a file is named `*.isolated.test.*` and gets modules of its
           own; `_testing/isolation.test.ts` holds every such file to the name.
        */
        projects: [
            {
                extends: true,
                test: {
                    name: "shared",
                    isolate: false,
                    exclude: [...configDefaults.exclude, "**/*.isolated.test.*"]
                }
            },
            {
                extends: true,
                test: { name: "isolated", isolate: true, include: ["**/*.isolated.test.*"] }
            }
        ],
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
