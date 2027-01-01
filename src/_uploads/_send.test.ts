import { expect, test, vi } from "vitest";

import { ApiError } from "../_contexts/api/ApiError";
import { UploadApi } from "../_contexts/api/uploads";
import { Upload, UploadProgress } from "../_models/Upload";
import { id } from "../_testing/access";
import { sendFile } from "./_send";

const CONTENT = "abcdefghij";

const upload = (over: Partial<Upload> = {}): Upload => ({
    id: id("clip"),
    categoryId: id("hike"),
    categoryName: "Hike",
    status: "uploading",
    reason: null,
    fileName: "clip.mov",
    fileSize: CONTENT.length,
    fileModified: null,
    receivedBytes: 0,
    created: "2027-07-05T12:00:00Z",
    processing: null,
    ...over
});

// the API with one file, which does what its real one does with a chunk out of place
const server = (there = "") => {
    let content = there;
    let failures: Error[] = [];

    const progress = (): UploadProgress => ({
        receivedBytes: content.length,
        status: content.length === CONTENT.length ? "checking" : "uploading"
    });

    return {
        content: () => content,
        // what the next chunks are answered with. With `kept` the chunk did arrive
        fail: (...errors: Error[]) => (failures = errors),
        api: {
            get: vi.fn(() => Promise.resolve(upload({ ...progress() }))),
            append: vi.fn(async (_: string, offset: number, chunk: Blob) => {
                const failure = failures.shift();

                if (failure && !(failure as Error & { kept?: boolean }).kept) {
                    throw failure;
                }

                if (offset !== content.length) {
                    throw new ApiError(409, "Conflict", "", progress());
                }

                content += await chunk.text();

                if (failure) {
                    throw failure;
                }

                return progress();
            })
        } satisfies Pick<UploadApi, "get" | "append">
    };
};

const send = (
    s: ReturnType<typeof server>,
    from = upload(),
    signal = new AbortController().signal
) => {
    const seen: number[] = [];

    return {
        seen,
        done: sendFile(s.api, new Blob([CONTENT]), from, 4, at => seen.push(at), signal, 1)
    };
};

test("sends one chunk after another, saying how far it is", async () => {
    const s = server();
    const { seen, done } = send(s);

    expect(await done).toBe("checking");
    expect(s.content()).toBe(CONTENT);
    expect(seen).toEqual([0, 4, 8, 10]);
});

test("carries on where the API has got to", async () => {
    const s = server("abcdef");

    expect(await send(s, upload({ receivedBytes: 6 })).done).toBe("checking");
    expect(s.content()).toBe(CONTENT);
    expect(s.api.append).toHaveBeenCalledTimes(1);
});

test("one that is all there without that being noted still gets finished", async () => {
    const s = server(CONTENT);

    expect(await send(s, upload({ receivedBytes: 10 })).done).toBe("checking");
    expect(s.api.append).toHaveBeenCalledTimes(1);
});

test("a broken connection costs one chunk, and one that did arrive nothing", async () => {
    const s = server();

    s.fail(
        new TypeError("Failed to fetch"),
        new ApiError(502, "Bad Gateway", ""),
        Object.assign(new TypeError("Failed to fetch"), { kept: true })
    );

    expect(await send(s).done).toBe("checking");
    expect(s.content()).toBe(CONTENT);
    // two that failed, and the three there are
    expect(s.api.append).toHaveBeenCalledTimes(5);
});

test("asks where to go on when it is out of step", async () => {
    const s = server("abcdef");

    expect(await send(s, upload({ receivedBytes: 2 })).done).toBe("checking");
    expect(s.content()).toBe(CONTENT);
});

test.each([
    ["a refusal", new ApiError(404, "Not Found", "")],
    ["a full disk", new ApiError(507, "Insufficient Storage", "")]
])("does not try again after %s", async (_, error) => {
    const s = server();

    s.fail(error);

    await expect(send(s).done).rejects.toBe(error);
    expect(s.api.append).toHaveBeenCalledTimes(1);
});

test("gives up in the end", async () => {
    const s = server();
    const error = new TypeError("Failed to fetch");

    s.fail(...Array.from({ length: 20 }, () => error));

    await expect(send(s).done).rejects.toBe(error);
    expect(s.api.append).toHaveBeenCalledTimes(8);
});

test("stops when told to, also while waiting to try again", async () => {
    const s = server();
    const abort = new AbortController();

    s.fail(...Array.from({ length: 20 }, () => new TypeError("Failed to fetch")));
    const { done } = send(s, upload(), abort.signal);

    setTimeout(() => abort.abort(), 5);

    await expect(done).rejects.toMatchObject({ name: "AbortError" });
});
