import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { QueryClientProvider } from "@tanstack/solid-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { id } from "../_testing/access";
import { answering, failure, testQueryClient } from "../_testing/api";
import LinkViewer from "./LinkViewer";
import { buildViewOnlyLink, isViewOnlyLink } from "./viewOnlyLink";

beforeEach(() => {
    // each refusal is logged by the session as well, for whoever has to find out why
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    window.history.replaceState(undefined, "", new URL(buildViewOnlyLink("abc")));
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.history.replaceState(undefined, "", "/");
});

const media = (name: string, type = "photo") => ({
    id: id(name),
    type,
    files: [
        {
            id: id(`${name}-small`),
            scale: "qvg-fill",
            type: type === "video" ? "video-poster" : type,
            path: `/${name}-small`
        },
        { id: id(`${name}-big`), scale: "full-hd", type, path: `/${name}-big` }
    ]
});

const hike = {
    name: "Hike",
    effectiveDate: "2027-07-04",
    canJoin: false,
    media: [media("a"), media("b", "video"), media("c")]
};

const mount = (answers: { open?: () => unknown; category?: () => unknown } = {}) => {
    const sent: RequestInit[] = [];
    const asked = answering((path, init) => {
        sent.push(init!);

        return path === "shared"
            ? (answers.open ?? (() => ({ id: id("link"), expiresInSeconds: 3600 })))()
            : (answers.category ?? (() => hike))();
    });

    render(() => (
        <QueryClientProvider client={testQueryClient()}>
            <LinkViewer />
        </QueryClientProvider>
    ));

    return { asked, sent };
};

test("the link is traded for a cookie, and shows its category", async () => {
    const { asked, sent } = mount();

    expect(isViewOnlyLink()).toBe(true);
    expect(await screen.findByRole("heading", { name: "Hike" })).toBeInTheDocument();
    expect(screen.getByText(/2 photos and 1 video/)).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(document.title).toContain("Hike");

    // never in an address, which would be logged, and with cookies, which the photos need
    expect(asked).toEqual(["POST shared", `GET shared/${id("link")}`]);
    expect(sent[0]!.body).toBe(JSON.stringify({ token: "abc" }));
    expect(sent.every(init => init.credentials === "include")).toBe(true);
    // and it stays, to open again
    expect(window.location.hash).toBe("#abc");
});

test("stepping through the photos, and back out", async () => {
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Photo 1 of 3" }));

    const dialog = await screen.findByRole("dialog", { name: "Photo 1 of 3" });

    expect(within(dialog).getByRole("img")).toHaveAttribute("src", "/a-big");
    expect(within(dialog).queryByRole("button", { name: "Previous" })).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Next" }));
    expect(await screen.findByRole("dialog", { name: "Video 2 of 3" })).toBeInTheDocument();
    expect(document.querySelector("video")).toHaveAttribute("src", "/b-big");

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "ArrowRight" });
    expect(await screen.findByRole("dialog", { name: "Photo 3 of 3" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next" })).not.toBeInTheDocument();

    // as going back does, which on a phone is how people close things
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(window.location.hash).toBe("#abc");
});

test("one that has been turned off says so", async () => {
    mount({ open: () => failure(404) });

    expect(await screen.findByRole("alert")).toHaveTextContent("This link does not work");
});

test("as does one with the end of its address missing, without asking", async () => {
    window.history.replaceState(undefined, "", "/shared");

    const { asked } = mount();

    expect(await screen.findByRole("alert")).toHaveTextContent("part of it is missing");
    expect(asked).toEqual([]);
});

test("a failure that is not the link's is not blamed on it", async () => {
    mount({ open: () => failure(500) });

    expect(await screen.findByRole("alert")).toHaveTextContent("usually temporary");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
});

test("a browser that keeps no cookies is told", async () => {
    mount({ category: () => failure(401) });

    expect(await screen.findByRole("alert")).toHaveTextContent("Allow cookies");
});

test("keeping access is offered only where the link lets people", async () => {
    mount();
    await screen.findByRole("heading", { name: "Hike" });
    expect(screen.queryByRole("link", { name: "Sign in to keep access" })).not.toBeInTheDocument();
    cleanup();

    mount({ category: () => ({ ...hike, canJoin: true }) });
    expect(await screen.findByRole("link", { name: "Sign in to keep access" })).toHaveAttribute(
        "href",
        `${window.location.origin}/auth/keep-access#abc`
    );
});

test("a category with nothing in it yet", async () => {
    mount({ category: () => ({ ...hike, media: [] }) });

    expect(await screen.findByText(/nothing here yet/)).toBeInTheDocument();
});
