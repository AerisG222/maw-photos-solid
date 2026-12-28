import { afterEach, expect, test } from "vitest";

import {
    buildInvitationLink,
    dropInvitationToken,
    readInvitationToken,
    takeInvitationLink
} from "./invitationToken";

afterEach(() => {
    dropInvitationToken();
    window.history.replaceState(undefined, "", "/");
});

test("the token leaves the address, and is kept while signing in", () => {
    window.history.replaceState(undefined, "", new URL(buildInvitationLink("abc")));
    takeInvitationLink();

    expect(window.location.href).toBe(`${window.location.origin}/auth/invitation`);
    expect(readInvitationToken()).toBe("abc");

    // back from signing in, with nothing after the address
    takeInvitationLink();
    expect(readInvitationToken()).toBe("abc");
});

test("another page's hash is its own", () => {
    window.history.replaceState(undefined, "", "/auth/add-sign-in#abc");
    takeInvitationLink();

    expect(readInvitationToken()).toBeUndefined();
    expect(window.location.hash).toBe("#abc");
});
