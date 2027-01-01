import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";

import { AuthContext } from "../../_contexts/AuthContext";
import { WindowSizeProvider } from "../../_contexts/WindowSizeContext";
import { WithRouter } from "../../_router/testing";
import { id } from "../../_testing/access";
import { ApiProvider, answering } from "../../_testing/api";
import { signedInAs, submission } from "../../_testing/sharing";
import CategoryContributions from "./CategoryContributions";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const mount = (answer: object) => {
    const asked = answering(path =>
        path === "submissions/unfiled"
            ? [{ id: id("x"), slug: "x", type: "photo", created: "2027-07-05", files: [] }]
            : { canAdd: false, needsApproval: false, canDecide: false, submissions: [], ...answer }
    );
    const { container } = render(() => (
        <ApiProvider>
            <AuthContext value={signedInAs("anna")}>
                <WithRouter>
                    <WindowSizeProvider>
                        <CategoryContributions categoryId={id("hike")} />
                    </WindowSizeProvider>
                </WithRouter>
            </AuthContext>
        </ApiProvider>
    ));

    return { asked, container };
};

test("draws and asks nothing more for somebody only looking", async () => {
    const { asked, container } = mount({});

    await waitFor(() => expect(asked).toHaveLength(1));
    await new Promise(resolve => setTimeout(resolve, 20));

    expect(asked).toEqual([`GET categories/${id("hike")}/submissions`]);
    expect(container).toHaveTextContent("");
});

test("whoever runs it can add to it, and decide", async () => {
    mount({ canAdd: true, canDecide: true, submissions: [submission("1")] });

    expect(await screen.findByRole("button", { name: "Add media" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Waiting for approval" })).toHaveTextContent(
        "Nobody it is shared with sees these until you decide."
    );
    expect(screen.getByRole("button", { name: "Approve 1 media item" })).toBeInTheDocument();
});

test("photos in no category can be added from here", async () => {
    const { asked } = mount({ canAdd: true, canDecide: true });

    fireEvent.click(await screen.findByRole("button", { name: "Add media" }));
    fireEvent.click(await screen.findByRole("checkbox", { name: "x" }));
    fireEvent.click(await screen.findByRole("button", { name: "Add 1 media item" }));

    await waitFor(() => expect(asked).toContain(`POST categories/${id("hike")}/media`));
});

test("one declined here is not offered here again, but for whoever decides", async () => {
    const declined = submission("x", { isYours: true, declinedAt: "2027-07-06" });

    mount({ canAdd: true, needsApproval: true, submissions: [declined] });

    expect(await screen.findByText(/1 media item you added was declined/)).toBeInTheDocument();
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(screen.queryByRole("button", { name: "Add media" })).not.toBeInTheDocument();

    cleanup();
    mount({ canAdd: true, canDecide: true, submissions: [declined] });

    expect(await screen.findByRole("button", { name: "Add media" })).toBeInTheDocument();
});

test("whoever added photos sees them wait, and is told of those declined", async () => {
    const yours = { canDecide: false, isYours: true };

    mount({
        submissions: [
            submission("1", yours),
            submission("2", { ...yours, declinedAt: "2027-07-06" })
        ]
    });

    expect(await screen.findByRole("region", { name: "Waiting for approval" })).toHaveTextContent(
        "1 media item waiting for approval. Only you see these"
    );
    expect(screen.getByText(/1 media item you added was declined/)).toBeInTheDocument();
});
