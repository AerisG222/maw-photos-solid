import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { JSX } from "@solidjs/web";
import { Loading } from "solid-js";
import { afterEach, expect, test, vi } from "vitest";

import { AuthContext } from "../../_contexts/AuthContext";
import { WithRouter } from "../../_router/testing";
import { id } from "../../_testing/access";
import { ApiProvider } from "../../_testing/api";
import { servingSharing, shareLink, signedInAs } from "../../_testing/sharing";
import CategoryLinks from "../../category/components/CategoryLinks";
import AllLinks from "./AllLinks";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const mount = (what: () => JSX.Element) =>
    render(() => (
        <ApiProvider>
            <AuthContext value={signedInAs("anna", ["category:create"])}>
                <WithRouter>
                    <Loading>{what()}</Loading>
                </WithRouter>
            </AuthContext>
        </ApiProvider>
    ));

const OF_HIKE = `share-links?categoryId=${id("hike")}`;

const mountHike = (...links: ReturnType<typeof shareLink>[]) => {
    const written = servingSharing({ [OF_HIKE]: links });

    mount(() => <CategoryLinks categoryId={id("hike")} />);

    return written;
};

test("one is made with nothing filled in, or with who it is for and an end", async () => {
    const written = mountHike();
    const make = await screen.findByRole("button", { name: "Make a link" });

    fireEvent.click(make);
    await waitFor(() => expect(written).toHaveLength(1));
    await waitFor(() => expect(make).toBeEnabled());

    fireEvent.input(screen.getByLabelText("Who it is for"), { target: { value: " the team " } });
    fireEvent.input(screen.getByLabelText("Stops working"), {
        target: { value: "2027-08-01T18:30" }
    });
    fireEvent.click(make);
    await waitFor(() => expect(written).toHaveLength(2));

    expect(written).toEqual([
        ["POST share-links", { categoryId: id("hike"), label: null, expires: null }],
        [
            "POST share-links",
            {
                categoryId: id("hike"),
                label: "the team",
                expires: new Date(2027, 7, 1, 18, 30).toISOString()
            }
        ]
    ]);
    // the next is for somebody else
    await waitFor(() => expect(screen.getByLabelText("Who it is for")).toHaveValue(""));
});

test("each can be copied, but for one whose token is lost", async () => {
    mountHike(shareLink("team"), shareLink("old", { token: null }));

    expect(await screen.findByLabelText("Link: team")).toHaveValue(
        `${window.location.origin}/shared#team-token`
    );
    expect(screen.queryByLabelText("Link: old")).not.toBeInTheDocument();
    expect(screen.getByRole("listitem", { name: "old" })).toHaveTextContent(
        "can not be copied again"
    );
});

test("an end is moved, and taken away", async () => {
    const expires = "2027-08-01T18:30:42.5Z";
    const written = mountHike(shareLink("team", { state: "ended", expires }));

    fireEvent.click(await screen.findByRole("button", { name: "Change: team" }));

    let dialog = await screen.findByRole("dialog", { name: "Change Link" });

    fireEvent.input(within(dialog).getByLabelText("Who it is for"), {
        target: { value: "the club" }
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "Change: team" }));
    dialog = await screen.findByRole("dialog", { name: "Change Link" });
    fireEvent.input(within(dialog).getByLabelText("Stops working"), { target: { value: "" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(written).toHaveLength(2));
    expect(written).toEqual([
        // as it was, and not the minute it was shown as
        [`PUT share-links/${id("team")}`, { label: "the club", expires }],
        [`PUT share-links/${id("team")}`, { label: "team", expires: null }]
    ]);
});

test("turning one off asks first", async () => {
    const written = mountHike(shareLink("team"), shareLink("loose", { state: "off", token: null }));

    expect(await screen.findByText("1 link turned off")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Turn off: loose" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Turn off: team" }));

    const dialog = await screen.findByRole("alertdialog");

    expect(dialog).toHaveTextContent("for good");
    expect(written).toEqual([]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Turn off" }));

    await waitFor(() => expect(written).toEqual([[`DELETE share-links/${id("team")}`, undefined]]));
});

test("all of them say which category they are to, and those unused for longest can come first", async () => {
    servingSharing({
        "share-links": [
            shareLink("team", { lastUsed: "2027-07-09T12:00:00Z" }),
            shareLink("gran", { createdBy: id("max"), createdByName: "Max" })
        ]
    });
    mount(() => <AllLinks />);

    const list = await screen.findByRole("list", { name: "Links" });
    const names = () =>
        within(list)
            .getAllByRole("listitem")
            .map(item => item.getAttribute("aria-label"));

    expect(names()).toEqual(["team", "gran"]);
    expect(within(list).getAllByRole("link", { name: "Hike" })[0]).toHaveAttribute(
        "href",
        "/categories/2027/hike/grid"
    );
    expect(screen.getByRole("listitem", { name: "gran" })).toHaveTextContent(
        /never opened.*by Max/
    );
    expect(screen.getByRole("listitem", { name: "team" })).not.toHaveTextContent("by Anna");

    fireEvent.change(screen.getByRole("combobox"), { target: { value: "use" } });
    await waitFor(() => expect(names()).toEqual(["gran", "team"]));
});
