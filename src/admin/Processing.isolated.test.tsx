import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";

import { FullscreenProvider } from "../_contexts/FullscreenContext";
import {
    ArchiveStatus,
    ProcessingFailure,
    ProcessingStatus,
    Processor
} from "../_models/ProcessingStatus";
import { WithRouter } from "../_router/testing";
import { id } from "../_testing/access";
import { ApiProvider, answering } from "../_testing/api";
import Processing from "./Processing";

vi.mock("./components/Toolbar", () => ({ default: () => <nav /> }));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const processor = (name: string, over: Partial<Processor> = {}): Processor => ({
    name,
    stages: [1, 2, 3],
    isCurrent: true,
    isSilent: false,
    lastSeen: "2027-01-01T12:00:00Z",
    workingOn: [],
    ...over
});

const failure = (name: string, over: Partial<ProcessingFailure> = {}): ProcessingFailure => ({
    id: id(name),
    stage: 1,
    fileName: `${name}.jpg`,
    fileSize: 2_000_000,
    userName: "Ann",
    mediaId: null,
    categoryName: "Hike",
    categoryYear: 2027,
    categorySlug: "hike",
    error: "no room",
    claimedBy: "server",
    finished: "2027-01-01T12:00:00Z",
    ...over
});

const archive = (over: Partial<ArchiveStatus> = {}): ArchiveStatus => ({
    waiting: 0,
    bytes: 0,
    failed: 0,
    error: null,
    oldest: null,
    isLate: false,
    archived: 3,
    lastArchived: "2027-01-01T12:00:00Z",
    ...over
});

const mount = (over: Partial<ProcessingStatus> = {}, waiting = [0, 0, 0, 0]) => {
    let failures = over.failures ?? [];
    const sent: unknown[] = [];

    answering((path, init) => {
        if (init?.method === "POST") {
            const { taskIds } = JSON.parse(init.body as string) as { taskIds: string[] | null };

            sent.push([path, taskIds]);
            failures = taskIds ? failures.filter(f => !taskIds.includes(f.id)) : [];

            return new Response(null, { status: 204 });
        }

        return {
            stages: waiting.map((count, i) => ({
                stage: i + 1,
                waiting: count,
                retrying: 0,
                claimed: 0,
                failed: failures.filter(f => f.stage === i + 1).length,
                oldest: count > 0 ? "2027-01-01T12:00:00Z" : null
            })),
            processors: [processor("server")],
            archive: archive(),
            ...over,
            failures
        };
    });

    render(() => (
        <ApiProvider>
            <WithRouter>
                <FullscreenProvider>
                    <Processing />
                </FullscreenProvider>
            </WithRouter>
        </ApiProvider>
    ));

    return sent;
};

const row = async (table: string, name: string) =>
    within(await screen.findByRole("table", { name: table }))
        .getByRole("rowheader", { name })
        .closest("tr");

test("says what waits that nobody would do", async () => {
    mount({}, [3, 0, 0, 1]);

    expect(await row("Work", "Thumbnails")).toHaveTextContent("Thumbnails3000");
    expect(screen.getAllByRole("status").map(s => s.textContent)).toEqual([
        "Full size: 1 file waiting, and no processor is running that makes this."
    ]);
});

test("tells a processor that is waiting from one that stopped", async () => {
    mount(
        {
            processors: [
                processor("busy", { workingOn: [3] }),
                processor("idle"),
                processor("gone", { isSilent: true }),
                processor("old", { isCurrent: false, stages: [4] })
            ]
        },
        [0, 0, 0, 1]
    );

    expect(await row("Processors", "busy")).toHaveTextContent("Working on video playback");
    expect(await row("Processors", "idle")).toHaveTextContent("Waiting for work");
    expect(await row("Processors", "gone")).toHaveTextContent("Stopped asking for work");
    expect(await row("Processors", "old")).toHaveTextContent("Has to be updated");
    // it asks, but is given nothing
    expect(screen.getByRole("status")).toHaveTextContent("Full size: 1 file waiting");
});

test("one that failed can be tried again, and so can all of them", async () => {
    const sent = mount({ failures: [failure("a"), failure("b"), failure("c", { stage: 4 })] });

    const list = await screen.findByRole("list", { name: "Failed" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    expect(within(list).getAllByRole("listitem")[0]).toHaveTextContent("no room");
    expect(within(list).getAllByRole("link", { name: "Hike" })[0]).toHaveAttribute(
        "href",
        "/categories/2027/hike/grid"
    );

    fireEvent.click(within(list).getByRole("button", { name: "Try a.jpg again" }));
    await waitFor(() => expect(screen.queryByText("a.jpg")).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "Try all again" }));
    await waitFor(() => expect(screen.queryByText("b.jpg")).not.toBeInTheDocument());

    expect(sent).toEqual([
        ["processing/retry", [id("a")]],
        ["processing/retry", null]
    ]);
});

test("says when there is only one copy of what was uploaded", async () => {
    mount();

    expect(await screen.findByText("Every published original has one, on AWS.")).toBeVisible();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    cleanup();

    mount({
        archive: archive({
            waiting: 2,
            bytes: 5_000_000,
            failed: 1,
            error: "Access Denied",
            oldest: "2026-12-01T12:00:00Z",
            isLate: true
        })
    });

    expect(await screen.findByRole("status")).toHaveTextContent(
        "Second copies: 2 files waiting, for more than a day."
    );
    expect(screen.getByText("2 originals (5.00 MB) waiting to be copied to AWS.")).toBeVisible();
    expect(screen.getByText(/1 file could not be copied/)).toHaveTextContent("Access Denied");
});
