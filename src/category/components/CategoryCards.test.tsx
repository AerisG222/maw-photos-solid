import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { JSX } from "@solidjs/web";
import { Loading } from "solid-js";
import { useLocation } from "@tanstack/solid-router";
import { afterEach, expect, test, vi } from "vitest";

import { AllSettingsProvider } from "../../_contexts/settings/AllSettingsProvider";
import { AuthContext } from "../../_contexts/AuthContext";
import { WithRouter } from "../../_router/testing";
import { id, refusal } from "../../_testing/access";
import { ApiProvider } from "../../_testing/api";
import {
    audience,
    managed,
    servingSharing,
    sharingGroup,
    signedInAs
} from "../../_testing/sharing";
import NewCategoryButton from "../../categories/components/NewCategoryButton";
import CategoryDetailsCard from "./CategoryDetailsCard";
import CategorySharingCard from "./CategorySharingCard";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const Address = () => {
    const location = useLocation();

    return <output>{location().pathname}</output>;
};

const mount = (what: () => JSX.Element, auth = signedInAs("anna", ["category:create"])) =>
    render(() => (
        <ApiProvider>
            <AuthContext value={auth}>
                <AllSettingsProvider>
                    <WithRouter>
                        <Loading>{what()}</Loading>
                        <Address />
                    </WithRouter>
                </AllSettingsProvider>
            </AuthContext>
        </ApiProvider>
    ));

const HIKE = `categories/${id("hike")}`;

const photo = (name: string) => ({
    id: id(name),
    slug: name,
    type: "photo",
    files: [{ id: id(`${name}-file`), scale: "qqvg-fill", type: "photo", path: `/${name}.avif` }]
});

// as the ordinary listings have it
const listed = (teaser?: ReturnType<typeof photo>) => ({ ...managed(), teaser, mediaTypes: [] });

const manage = (
    { category = managed(), sharing = audience(), more = {} } = {},
    write?: (request: string) => unknown,
    auth = signedInAs("anna", ["category:create"])
) => {
    const written = servingSharing(
        {
            [`categories/managed/${id("hike")}`]: category,
            [`${HIKE}/sharing`]: sharing,
            [HIKE]: listed(photo("summit")),
            ...more
        },
        write
    );

    mount(
        () => (
            <>
                <CategoryDetailsCard categoryId={id("hike")} />
                <CategorySharingCard categoryId={id("hike")} />
            </>
        ),
        auth
    );

    return written;
};

test("only whoever may make a category is offered to", async () => {
    servingSharing({});
    mount(
        () => (
            <>
                <NewCategoryButton />
                <p>here</p>
            </>
        ),
        signedInAs("max")
    );

    expect(await screen.findByText("here")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

test("a new category is made as typed", async () => {
    const written = servingSharing(
        { [`categories/managed/${id("new")}`]: managed({ id: id("new"), mediaCount: 0 }) },
        () => id("new")
    );

    mount(() => <NewCategoryButton />);
    fireEvent.click(await screen.findByRole("button", { name: "New category" }));

    const dialog = await screen.findByRole("dialog", { name: "New Category" });
    const create = within(dialog).getByRole("button", { name: "Create" });

    expect(create).toBeDisabled();
    // only for those who look after it
    expect(within(dialog).queryByRole("checkbox")).not.toBeInTheDocument();

    fireEvent.input(within(dialog).getByLabelText("Name"), { target: { value: " Hike " } });
    fireEvent.input(within(dialog).getByLabelText("Date"), { target: { value: "2027-07-04" } });
    fireEvent.click(create);

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(written).toEqual([
        ["POST categories", { name: "Hike", effectiveDate: "2027-07-04", inLibrary: false }]
    ]);
    // then on to it
    await waitFor(() =>
        expect(screen.getByRole("status")).toHaveTextContent("/categories/2027/hike/grid")
    );
});

test("sharing with a group asks first, and keeps the others it is shared with", async () => {
    const written = manage({
        sharing: audience({
            groups: [
                sharingGroup("admin", { isAdmin: true, isShared: true, ownerId: null }),
                sharingGroup("family", { isShared: true }),
                sharingGroup("friends")
            ]
        })
    });

    fireEvent.click(await screen.findByRole("button", { name: "Share: friends" }));

    const dialog = await screen.findByRole("alertdialog");

    expect(dialog).toHaveTextContent("friends will see its 3 media items, and any you add later");
    expect(dialog).toHaveTextContent("already shared with family");
    expect(written).toEqual([]);

    fireEvent.click(within(dialog).getByRole("button", { name: "Share" }));

    await waitFor(() =>
        expect(written).toEqual([
            [`PUT ${HIKE}/groups`, { groups: [id("admin"), id("family"), id("friends")] }]
        ])
    );
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
});

test("a refusal stays with the question", async () => {
    manage({ sharing: audience({ groups: [sharingGroup("friends")] }) }, () =>
        refusal(403, "Not for you to share.")
    );
    fireEvent.click(await screen.findByRole("button", { name: "Share: friends" }));

    const dialog = await screen.findByRole("alertdialog");

    fireEvent.click(within(dialog).getByRole("button", { name: "Share" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Not for you to share.");
});

test("one of the site's groups is asked for, and the asking taken back", async () => {
    const site = { ownerId: null, ownerName: null, needsReview: true };
    const written = manage({
        sharing: audience({
            groups: [
                sharingGroup("family", site),
                sharingGroup("club", { ...site, request: "waiting" }),
                sharingGroup("team", { ...site, request: "declined" })
            ]
        })
    });

    fireEvent.click(await screen.findByRole("button", { name: "Ask to share: family" }));
    await waitFor(() => expect(written).toHaveLength(1));
    fireEvent.click(screen.getByRole("button", { name: "Stop asking: club" }));
    await waitFor(() => expect(written).toHaveLength(2));

    expect(written.map(([request]) => request)).toEqual([
        `PUT ${HIKE}/share-requests/${id("family")}`,
        `DELETE ${HIKE}/share-requests/${id("club")}`
    ]);
    expect(screen.getByRole("listitem", { name: "team" })).toHaveTextContent(
        "declined by an admin"
    );
    expect(screen.getByRole("button", { name: "Ask again: team" })).toBeInTheDocument();
});

test("a group it is shared with may be let add photos", async () => {
    const written = manage({
        sharing: audience({
            groups: [sharingGroup("friends", { isShared: true }), sharingGroup("family")]
        })
    });

    // not before it can see them
    expect(await screen.findAllByRole("checkbox", { name: "may add media" })).toHaveLength(1);
    fireEvent.click(screen.getByRole("checkbox", { name: "may add media" }));

    await waitFor(() =>
        expect(written).toEqual([
            [`PUT ${HIKE}/groups/${id("friends")}/can-contribute`, { canContribute: true }]
        ])
    );
});

test("shared with one person, picked from those not there already", async () => {
    const written = manage({
        sharing: audience({ people: [{ id: id("gran"), name: "Gran" }] }),
        more: {
            "groups/people": ["anna", "gran", "max"].map(name => ({
                id: id(name),
                name,
                groupIds: []
            }))
        }
    });

    const picker = await screen.findByRole("combobox", { name: "Share with" });

    expect(
        within(picker)
            .getAllByRole("option")
            .map(o => o.textContent)
    ).toEqual(["Choose somebody", "max"]);

    fireEvent.change(picker, { target: { value: id("max") } });
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    fireEvent.click(
        within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Share" })
    );

    await waitFor(() => expect(written).toEqual([[`PUT ${HIKE}/people/${id("max")}`, undefined]]));
});

test("the library is shared with groups only", async () => {
    manage(
        {
            category: managed({ ownerId: null, ownerName: null, isDraft: false }),
            sharing: audience({ groups: [sharingGroup("family", { isShared: true })] })
        },
        undefined,
        signedInAs("mike", [], true)
    );

    expect(await screen.findByRole("listitem", { name: "family" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "People" })).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "may add media" })).not.toBeInTheDocument();
});

test("moving a shared one to another year warns about its links", async () => {
    const written = manage({ category: managed({ isDraft: false }) });
    const date = await screen.findByLabelText("Date");

    fireEvent.input(date, { target: { value: "2027-08-01" } });
    expect(screen.queryByText(/stop working/)).not.toBeInTheDocument();

    fireEvent.input(date, { target: { value: "2026-08-01" } });
    expect(await screen.findByText(/stop working/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
        expect(written).toEqual([[`PUT ${HIKE}`, { name: "Hike", effectiveDate: "2026-08-01" }]])
    );
});

test("an admin gives it to somebody else, having been told what goes with it", async () => {
    const written = manage(
        {
            category: managed({ isDraft: false }),
            more: {
                "categories/owners": [
                    { id: id("max"), name: "Max" },
                    { id: id("mike"), name: "Mike" }
                ]
            }
        },
        undefined,
        signedInAs("mike", [], true)
    );

    const owner = await screen.findByRole("combobox", { name: "Owner" });

    // she can no longer be given one, and still has it
    await waitFor(() =>
        expect(
            within(owner)
                .getAllByRole("option")
                .map(o => o.textContent)
        ).toEqual(["The site's library", "You", "Max", "Anna"])
    );
    expect(owner).toHaveValue(id("anna"));
    expect(screen.getByRole("button", { name: "Change owner" })).toBeDisabled();

    fireEvent.change(owner, { target: { value: id("max") } });
    fireEvent.click(screen.getByRole("button", { name: "Change owner" }));

    const dialog = await screen.findByRole("alertdialog");

    expect(dialog).toHaveTextContent("Max will decide who sees it");
    expect(dialog).toHaveTextContent("belongs to Anna goes with it");
    expect(dialog).toHaveTextContent("Anna will not, unless");
    fireEvent.click(within(dialog).getByRole("button", { name: "Change owner" }));

    await waitFor(() => expect(written).toEqual([[`PUT ${HIKE}/owner`, { ownerId: id("max") }]]));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());

    fireEvent.change(owner, { target: { value: "library" } });
    fireEvent.click(screen.getByRole("button", { name: "Change owner" }));
    fireEvent.click(
        within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Change owner" })
    );

    await waitFor(() => expect(written[1]).toEqual([`PUT ${HIKE}/owner`, { ownerId: null }]));
});

test("an owner is not offered to give it away", async () => {
    manage();

    expect(await screen.findByRole("region", { name: "Name and date" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Owner" })).not.toBeInTheDocument();
});

test("a new name that changes its address is followed there", async () => {
    const served = { category: managed() };
    const written = servingSharing(
        {
            get [`categories/managed/${id("hike")}`]() {
                return served.category;
            },
            [`${HIKE}/sharing`]: audience(),
            [HIKE]: listed()
        },
        () => {
            served.category = managed({ name: "Long Hike", slug: "long-hike" });

            return undefined;
        }
    );

    mount(() => <CategoryDetailsCard categoryId={id("hike")} />);

    fireEvent.input(await screen.findByLabelText("Name"), { target: { value: "Long Hike" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
        expect(screen.getByRole("status")).toHaveTextContent("/categories/2027/long-hike/grid")
    );
    expect(written).toHaveLength(1);
});

test("another of its photos is chosen to stand for it", async () => {
    const written = manage({
        more: {
            [`${HIKE}/media`]: [photo("summit"), photo("lake")]
        }
    });

    fireEvent.click(await screen.findByRole("button", { name: "Choose another" }));

    const dialog = await screen.findByRole("dialog", { name: "Choose the Teaser" });

    expect(await within(dialog).findByTitle("Use summit")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(within(dialog).getByTitle("Use lake"));

    await waitFor(() => expect(written).toEqual([[`PUT ${HIKE}/teaser`, { mediaId: id("lake") }]]));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("one kept to fewer people is refused, and says so where it was picked", async () => {
    manage(
        {
            more: {
                [`${HIKE}/media`]: [photo("summit"), photo("lake")]
            }
        },
        () => refusal(400, "That photo is restricted.")
    );

    fireEvent.click(await screen.findByRole("button", { name: "Choose another" }));
    fireEvent.click(await screen.findByTitle("Use lake"));

    expect(await screen.findByRole("alert")).toHaveTextContent("That photo is restricted.");
    expect(screen.getByRole("dialog", { name: "Choose the Teaser" })).toBeInTheDocument();
});

test("there is no teaser to choose before there are photos", async () => {
    manage({ more: { [HIKE]: listed() } });

    expect(await screen.findByRole("region", { name: "Name and date" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Teaser" })).not.toBeInTheDocument();
});

test("whoever has a draft is told to keep what they upload", async () => {
    manage({ category: managed({ isDraft: true }) });
    expect(await screen.findByText(/only one copy of what is uploaded here/)).toBeInTheDocument();
    cleanup();

    manage({ category: managed({ isDraft: false }) });
    expect(await screen.findByText(/Shared\./)).toBeInTheDocument();
    expect(screen.queryByText(/only one copy/)).not.toBeInTheDocument();
});
