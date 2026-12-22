import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";

/*
   A test that mocks a module has to run with modules of its own - see the
   `projects` in vite.config.ts. Shared, the real module is usually loaded
   already and the mock never reaches it, so the test quietly runs against the
   real thing and passes or fails by which files ran first. A package is no
   different: the app's module that imports it may be loaded already, holding
   the real one.

   The config can only tell such a file by its name, so this holds every one
   of them to it.
*/
const SRC = join(__dirname, "..");

const testFiles = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
        const path = join(dir, entry.name);

        return entry.isDirectory()
            ? testFiles(path)
            : /\.test\.tsx?$/.test(entry.name)
              ? [path]
              : [];
    });

const mocksModule = (source: string) => /vi\.(mock|doMock)\(\s*["']/.test(source);

describe("tests that mock a module", () => {
    test("are named to run isolated", () => {
        const misnamed = testFiles(SRC)
            .filter(path => !/\.isolated\.test\.tsx?$/.test(path))
            .filter(path => mocksModule(readFileSync(path, "utf8")))
            .map(path => relative(SRC, path));

        expect(misnamed).toEqual([]);
    });
});
