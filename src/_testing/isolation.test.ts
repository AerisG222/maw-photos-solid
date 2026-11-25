import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";

/*
   A test that mocks one of the app's own modules has to run with modules of
   its own - see the `projects` in vite.config.ts. Shared, the real module is
   usually loaded already and the mock never reaches it, so the test quietly
   runs against the real thing and passes or fails by which files ran first.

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

// a mock of a relative path is a mock of the app's own code; a package's is not
const mocksAppModule = (source: string) => /vi\.(mock|doMock)\(\s*["']\.{1,2}\//.test(source);

describe("tests that mock the app's own modules", () => {
    test("are named to run isolated", () => {
        const misnamed = testFiles(SRC)
            .filter(path => !/\.isolated\.test\.tsx?$/.test(path))
            .filter(path => mocksAppModule(readFileSync(path, "utf8")))
            .map(path => relative(SRC, path));

        expect(misnamed).toEqual([]);
    });
});
