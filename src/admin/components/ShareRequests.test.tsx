import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { Loading } from "solid-js";
import { afterEach, expect, test, vi } from "vitest";

import { WithRouter } from "../../_router/testing";
import { id } from "../../_testing/access";
import { ApiProvider } from "../../_testing/api";
import { servingSharing } from "../../_testing/sharing";
import ShareRequests from "./ShareRequests";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

test("an admin answers each, knowing how many would see it", async () => {
    const written = servingSharing({
        "access/share-requests": [
            {
                categoryId: id("hike"),
                categoryName: "Hike",
                categoryYear: 2027,
                categorySlug: "hike",
                mediaCount: 1,
                groupId: id("family"),
                groupName: "family",
                memberCount: 4,
                requestedBy: id("anna"),
                requestedByName: "Anna",
                created: "2027-07-05T12:00:00Z"
            }
        ]
    });

    render(() => (
        <ApiProvider>
            <WithRouter>
                <Loading>
                    <ShareRequests />
                </Loading>
            </WithRouter>
        </ApiProvider>
    ));

    expect(await screen.findByRole("listitem")).toHaveTextContent(
        /Anna asked .* 1 media item would be seen by 4 people\./
    );
    fireEvent.click(screen.getByRole("button", { name: "Share Hike with family" }));

    await waitFor(() =>
        expect(written).toEqual([
            [`PUT access/share-requests/${id("hike")}/${id("family")}`, { approve: true }]
        ])
    );
});
