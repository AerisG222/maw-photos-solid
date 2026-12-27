import { afterEach, expect, test } from "vitest";

import { dropSignInToken, keepSignInToken, readSignInToken, takeSignInLink } from "./signInToken";

afterEach(() => {
    dropSignInToken();
    window.history.replaceState(undefined, "", "/");
});

test("a link's token leaves the address, and is always a link's", () => {
    window.history.replaceState(undefined, "", "/auth/add-sign-in#abc");
    takeSignInLink();

    expect(window.location.href).toBe(`${window.location.origin}/auth/add-sign-in`);
    expect(readSignInToken()).toEqual({ kind: "link", token: "abc" });
});

test("coming back from signing in keeps what was there", () => {
    keepSignInToken({ kind: "code", token: "c" });
    window.history.replaceState(undefined, "", "/auth/add-sign-in");
    takeSignInLink();
    // another page's hash is its own
    window.history.replaceState(undefined, "", "/categories#abc");
    takeSignInLink();

    expect(readSignInToken()).toEqual({ kind: "code", token: "c" });
});
