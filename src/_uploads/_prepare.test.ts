import { expect, test } from "vitest";

import { UploadCandidate, UploadMatch } from "../_models/Upload";
import { id } from "../_testing/access";
import { findUploads, inOrder, whyNot } from "./_prepare";

const file = (name: string, size = 3) =>
    new File(["x".repeat(size)], name, { lastModified: Date.UTC(2027, 6, 4) });

const limits = { extensions: [".jpg", ".mov"], maxFileBytes: 5 };

test("says what can not be sent before trying", () => {
    expect(whyNot(file("IMG 1 (1).JPG"), limits)).toBeUndefined();
    expect(whyNot(file("notes.txt"), limits)).toMatch(/not a kind/);
    expect(whyNot(file("empty.jpg", 0), limits)).toBe("empty");
    expect(whyNot(file("large.mov", 6), limits)).toBe("too large");
});

test("photos go before videos, and small ones first", () => {
    const names = inOrder([file("b.MOV", 1), file("c.jpg", 3), file("a.jpg", 2)]).map(f => f.name);

    expect(names).toEqual(["a.jpg", "c.jpg", "b.MOV"]);
});

test("asks about every file, a thousand at a time, and keeps each with its answer", async () => {
    const files = Array.from({ length: 1001 }, (_, i) => file(`${i}.jpg`));
    const asked: UploadCandidate[][] = [];
    let looked = 0;

    const chosen = await findUploads(
        {
            find: (_, candidates) => {
                asked.push([...candidates]);

                // in no particular order
                return Promise.resolve(
                    candidates
                        .map((_, fileIndex): UploadMatch => ({
                            fileIndex,
                            answer: "send",
                            uploadId: null,
                            categoryId: null,
                            categoryName: null,
                            mediaId: null,
                            canMove: false
                        }))
                        .reverse()
                );
            }
        },
        id("hike"),
        files,
        count => (looked = count),
        new AbortController().signal
    );

    expect(asked.map(a => a.length)).toEqual([1000, 1]);
    expect(looked).toBe(1001);
    expect(chosen).toHaveLength(1001);
    expect(chosen.every(c => c.file.name === c.candidate.name)).toBe(true);
    expect(asked[0]![0]).toEqual({
        name: "0.jpg",
        size: 3,
        modified: "2027-07-04T00:00:00.000Z",
        // of "xxx"
        sha256: "cd2eb0837c9b4c962c22d2ff8b5441b7b45805887f051d39bf133b583baf6860"
    });
});
