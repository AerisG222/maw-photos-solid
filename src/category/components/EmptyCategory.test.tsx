import { cleanup, render, screen } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";

import { id } from "../../_testing/access";
import { ApiProvider, answering } from "../../_testing/api";
import EmptyCategory from "./EmptyCategory";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const mount = (canDecide: boolean) => {
    answering(() => ({ canAdd: false, needsApproval: false, canDecide, submissions: [] }));
    render(() => (
        <ApiProvider>
            <EmptyCategory categoryId={id("hike")} />
        </ApiProvider>
    ));
};

test("tells whoever looks after it what they can do already", async () => {
    mount(true);

    expect(await screen.findByText(/name this category and choose who sees it/)).toBeVisible();
    expect(screen.getByText("No photos to show yet")).toBeVisible();
});

test("tells anybody else only that there is nothing", async () => {
    mount(false);

    expect(await screen.findByText("No photos to show yet")).toBeVisible();
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(screen.queryByText(/sidebar/)).not.toBeInTheDocument();
});
