import { cleanup, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";

import { ApiProvider } from "../../_testing/api";
import { signedIn } from "../../_testing/auth";
import { managed, ownGroup, servingSharing, signedInAs, submission } from "../../_testing/sharing";
import { AuthContext } from "../AuthContext";
import { useSharingArea } from "./sharing";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const Shown = () => {
    const area = useSharingArea();

    return (
        <output>
            {[
                area.isOffered() ? "offered" : "hidden",
                area.isOwner() ? "owner" : "guest",
                area.canInvite() ? "invites" : "does not invite",
                area.waitingCount()
            ].join(", ")}
        </output>
    );
};

const mount = (served: Record<string, unknown>, auth = signedInAs("max")) => {
    servingSharing(served);
    render(() => (
        <ApiProvider>
            <AuthContext value={auth}>
                <Shown />
            </AuthContext>
        </ApiProvider>
    ));
};

const shows = (text: string) =>
    waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(text));

test("is for whoever may make categories, with what waits for them", async () => {
    mount({ submissions: [submission("1")] }, signedInAs("anna", ["category:create"]));

    await shows("offered, owner, invites, 1");
});

test("is for whoever owns one, without the permission to make more", async () => {
    mount({ "categories/managed": [managed()] });

    await shows("offered, owner, invites, 0");
});

test("somebody in a group of a person's can leave it, and nothing else", async () => {
    mount({ "groups/mine": [ownGroup("friends")] });

    await shows("offered, guest, does not invite, 0");
});

test("is for whoever added photos to somebody else's category", async () => {
    mount({ submissions: [submission("1", { canDecide: false, isYours: true })] });

    await shows("offered, guest, does not invite, 0");
});

test("the site's own groups bring nothing to do here", async () => {
    mount({ "groups/mine": [ownGroup("family", { ownerId: null })] });
    await new Promise(resolve => setTimeout(resolve, 20));

    await shows("hidden, guest, does not invite, 0");
});

test("nobody signed in is asked about", async () => {
    mount({ "groups/mine": [ownGroup("friends")] }, signedIn({ isLoggedIn: false }));
    await new Promise(resolve => setTimeout(resolve, 20));

    await shows("hidden, guest, does not invite, 0");
});
