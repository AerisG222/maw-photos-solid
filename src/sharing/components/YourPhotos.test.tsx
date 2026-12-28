import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { Loading } from "solid-js";
import { afterEach, expect, test, vi } from "vitest";

import { AuthContext } from "../../_contexts/AuthContext";
import { id } from "../../_testing/access";
import { ApiProvider } from "../../_testing/api";
import { servingSharing, signedInAs, submission } from "../../_testing/sharing";
import YourPhotos from "./YourPhotos";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const mount = (served: Record<string, unknown>) => {
    const written = servingSharing(served);

    render(() => (
        <ApiProvider>
            <AuthContext value={signedInAs("max")}>
                <Loading>
                    <YourPhotos />
                </Loading>
            </AuthContext>
        </ApiProvider>
    ));

    return written;
};

test("whoever added them sees what became of them, and can take them back", async () => {
    const yours = { canDecide: false, isYours: true };
    const written = mount({
        submissions: [
            submission("1", yours),
            submission("2", { ...yours, declinedAt: "2027-07-06T12:00:00Z", reason: "blurry" })
        ]
    });

    const list = await screen.findByRole("list", { name: "Waiting or declined" });

    expect(list).toHaveTextContent("waiting for approval");
    expect(list).toHaveTextContent(/declined .*: blurry/);

    fireEvent.click(screen.getByRole("button", { name: "Withdraw 1" }));
    await waitFor(() =>
        expect(written).toEqual([
            [`POST categories/${id("hike")}/media/remove`, { mediaIds: [id("1")] }]
        ])
    );
});

test("has those in no category, and not those of others", async () => {
    mount({
        submissions: [submission("1")],
        "submissions/unfiled": [
            { id: id("x"), slug: "x", type: "photo", created: "2027-07-05", files: [] }
        ]
    });

    expect(await screen.findByRole("list", { name: "In no category" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Waiting or declined" })).not.toBeInTheDocument();
});

test("says what would be here", async () => {
    mount({});

    expect(await screen.findByText(/^Nothing here/)).toBeInTheDocument();
});
