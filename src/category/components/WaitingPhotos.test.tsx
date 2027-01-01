import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";

import { AuthContext } from "../../_contexts/AuthContext";
import { SubmissionDto, mapSubmission } from "../../_models/Submission";
import { WindowSizeProvider } from "../../_contexts/WindowSizeContext";
import { WithRouter } from "../../_router/testing";
import { id, refusal } from "../../_testing/access";
import { ApiProvider } from "../../_testing/api";
import {
    audience,
    servingSharing,
    sharingGroup,
    signedInAs,
    submission
} from "../../_testing/sharing";
import WaitingPhotos from "./WaitingPhotos";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const HIKE = `categories/${id("hike")}`;

const mount = (
    submissions: SubmissionDto[],
    {
        auth = signedInAs("anna"),
        groups = ["friends"],
        write = undefined as (() => unknown) | undefined
    } = {}
) => {
    const written = servingSharing(
        {
            [`${HIKE}/sharing`]: audience({
                groups: [
                    sharingGroup("admin", { isAdmin: true, isShared: true }),
                    ...groups.map(name => sharingGroup(name, { isShared: true }))
                ]
            })
        },
        write
    );

    render(() => (
        <ApiProvider>
            <AuthContext value={auth}>
                <WithRouter>
                    <WindowSizeProvider>
                        <WaitingPhotos submissions={submissions.map(mapSubmission)} />
                    </WindowSizeProvider>
                </WithRouter>
            </AuthContext>
        </ApiProvider>
    ));

    return written;
};

test("approves all but what was left out", async () => {
    const written = mount([submission("1"), submission("2")]);

    const batch = await screen.findByRole("article", { name: "From Max" });

    fireEvent.click(within(batch).getByRole("checkbox", { name: "2" }));
    fireEvent.click(await within(batch).findByRole("button", { name: "Approve 1 media item" }));

    await waitFor(() =>
        expect(written).toEqual([[`POST ${HIKE}/submissions/approve`, { mediaIds: [id("1")] }]])
    );
    // one group, so nobody to keep it from
    expect(within(batch).queryByRole("radio")).not.toBeInTheDocument();
});

test("approves for some groups only, once one is chosen", async () => {
    const written = mount([submission("1")], { groups: ["friends", "family"] });

    fireEvent.click(await screen.findByRole("radio", { name: "only some of its groups" }));

    const approve = screen.getByRole("button", { name: "Approve 1 media item" });

    await waitFor(() => expect(approve).toBeDisabled());
    expect(screen.queryByRole("checkbox", { name: "admin" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "family" }));
    await waitFor(() => expect(approve).toBeEnabled());
    fireEvent.click(approve);

    await waitFor(() =>
        expect(written).toEqual([
            [`POST ${HIKE}/submissions/approve`, { mediaIds: [id("1")], groups: [id("family")] }]
        ])
    );
});

test("the original can be downloaded while looking at one", async () => {
    vi.stubGlobal(
        "URL",
        Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => undefined })
    );
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockReturnValue();

    mount([
        submission("1", { original: { uploadId: id("upload"), fileName: "IMG_1 (1).jpg" } }),
        submission("2")
    ]);

    fireEvent.click(await screen.findByRole("button", { name: "Look closer at 1" }));
    fireEvent.click(await screen.findByRole("button", { name: "Original" }));

    await waitFor(() => expect(click).toHaveBeenCalled());
    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe("IMG_1 (1).jpg");

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() =>
        expect(screen.queryByRole("button", { name: "Original" })).not.toBeInTheDocument()
    );
    click.mockRestore();
});

test("declines with a reason", async () => {
    const written = mount([submission("1")]);

    fireEvent.click(await screen.findByRole("button", { name: "Decline" }));
    fireEvent.input(await screen.findByLabelText("Why, for Max to read"), {
        target: { value: "blurry" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Decline 1 media item" }));

    await waitFor(() =>
        expect(written).toEqual([
            [`POST ${HIKE}/submissions/decline`, { mediaIds: [id("1")], reason: "blurry" }]
        ])
    );
});

test("says so when somebody else decided first", async () => {
    mount([submission("1")], { write: () => refusal(409, "One is no longer waiting.") });
    fireEvent.click(await screen.findByRole("button", { name: "Approve 1 media item" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("One is no longer waiting.");
});

test("one batch for each who added some, waiting for the reader", async () => {
    mount([submission("1"), submission("2", { submittedBy: id("gran"), submittedByName: "Gran" })]);

    expect(await screen.findByText(/^Waiting for you\./)).toBeInTheDocument();
    expect(screen.getAllByRole("article").map(a => a.getAttribute("aria-label"))).toEqual([
        "From Max",
        "From Gran"
    ]);
});

test("an admin is told that somebody else will decide", async () => {
    mount([submission("1")], { auth: signedInAs("mike", [], true) });

    expect(await screen.findByText(/^Waiting for its owner/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Approve 1 media item" })).toBeInTheDocument();
});
