import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { installMapsLoader } from "./_mapsLoader";

interface Maps {
    importLibrary: (name: string) => Promise<unknown>;
    __ib__: () => void;
}

const maps = () => (window as unknown as { google: { maps: Maps } }).google.maps;
const scripts = () => [
    ...document.head.querySelectorAll<HTMLScriptElement>("script[src*='maps.googleapis.com']")
];

beforeEach(() => {
    vi.stubGlobal("google", undefined);
    installMapsLoader();
});

afterEach(() => {
    scripts().forEach(script => script.remove());
    vi.unstubAllGlobals();
});

test("libraries asked for together are one request, answered by google's own loader", async () => {
    const answers = Promise.all([maps().importLibrary("maps"), maps().importLibrary("marker")]);

    await vi.waitFor(() => expect(scripts()).toHaveLength(1));
    expect(new URL(scripts()[0]!.src).searchParams.get("libraries")).toBe("maps,marker");

    // what google's script does as it arrives
    maps().importLibrary = name => Promise.resolve(`the real ${name}`);
    maps().__ib__();

    expect(await answers).toEqual(["the real maps", "the real marker"]);
});

test("a script that did not arrive is asked for again the next time", async () => {
    const first = maps().importLibrary("maps");

    await vi.waitFor(() => expect(scripts()).toHaveLength(1));
    scripts()[0]!.dispatchEvent(new Event("error"));
    await expect(first).rejects.toThrow("could not load");

    void maps().importLibrary("maps");
    await vi.waitFor(() => expect(scripts()).toHaveLength(1));
});
