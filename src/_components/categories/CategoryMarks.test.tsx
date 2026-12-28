import { cleanup, render, screen, waitFor } from "@solidjs/testing-library";
import { QueryClientProvider } from "@tanstack/solid-query";
import { For, useContext } from "solid-js";
import { afterEach, expect, test, vi } from "vitest";

import { AuthContext } from "../../_contexts/AuthContext";
import { CategoryMarksContext, CategoryMarksProvider } from "../../_contexts/CategoryMarksContext";
import { ManagedCategory } from "../../_models/Sharing";
import { SubmissionDto } from "../../_models/Submission";
import { id } from "../../_testing/access";
import { answering, testQueryClient } from "../../_testing/api";
import { managed, signedInAs, submission } from "../../_testing/sharing";
import CategoryFilterOptions from "../filters/CategoryFilterOptions";
import CategoryMarks from "./CategoryMarks";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const Settled = () => {
    const marks = useContext(CategoryMarksContext);

    return <p>{marks.marksOf(id("hike")).length > 0 ? "settled" : "asking"}</p>;
};

const mount = (
    categories: ManagedCategory[],
    {
        filters = {},
        permissions = [] as string[],
        submissions = [] as SubmissionDto[],
        auth = signedInAs("anna", permissions)
    } = {}
) => {
    answering(path => (path === "submissions" ? submissions : categories));

    render(() => (
        <QueryClientProvider client={testQueryClient()}>
            <AuthContext value={auth}>
                <CategoryMarksProvider>
                    <Settled />
                    <For each={["hike", "beach", "party"]}>
                        {name => (
                            <p data-testid={name}>
                                <CategoryMarks categoryId={id(name)} />
                            </p>
                        )}
                    </For>
                    <CategoryFilterOptions filters={filters} onChange={() => undefined} />
                </CategoryMarksProvider>
            </AuthContext>
        </QueryClientProvider>
    ));
};

const filter = (name: string) => screen.queryByRole("checkbox", { name });

test("marks the reader's own, and nobody else's", async () => {
    mount([
        managed(),
        managed({ id: id("beach"), isDraft: false }),
        managed({ id: id("party"), ownerId: id("max"), isDraft: false })
    ]);

    expect(await screen.findByText("settled")).toBeInTheDocument();
    expect(screen.getByTestId("hike")).toHaveTextContent("your draft");
    expect(screen.getByTestId("beach")).toHaveTextContent(/^yours$/);
    expect(screen.getByTestId("party")).toBeEmptyDOMElement();
    expect(filter("My categories")).toBeInTheDocument();
});

test("an admin is told whose draft it is, and not asked about its photos", async () => {
    mount([managed(), managed({ id: id("party"), ownerId: null, ownerName: null })], {
        auth: signedInAs("mike", [], true),
        submissions: [submission("1")]
    });

    await waitFor(() =>
        expect(screen.getByTestId("hike")).toHaveTextContent("Anna's draft1 waiting")
    );
    // the library's, which only admins see on purpose
    expect(screen.getByTestId("party")).toBeEmptyDOMElement();
    expect(filter("Drafts and empty")).toBeInTheDocument();
});

test("counts the photos the reader is to approve", async () => {
    mount([managed({ isDraft: false })], {
        submissions: [
            submission("1"),
            submission("2"),
            // already decided
            submission("3", { declinedAt: "2027-07-06" })
        ]
    });

    await waitFor(() => expect(screen.getByTestId("hike")).toHaveTextContent("yours2 to approve"));
});

test("whoever added photos sees what became of them, and can find them", async () => {
    const yours = { canDecide: false, isYours: true, categoryOwnerId: id("max") };

    mount([], {
        submissions: [
            submission("1", yours),
            submission("2", { ...yours, declinedAt: "2027-07-06" })
        ]
    });

    await waitFor(() =>
        expect(screen.getByTestId("hike")).toHaveTextContent("1 waiting1 declined")
    );
    expect(filter("Pending photos")).toBeInTheDocument();
    expect(filter("My categories")).not.toBeInTheDocument();
});

test("the filters are offered to whoever may make categories, before they have any", () => {
    mount([], { permissions: ["category:create"] });

    expect(filter("My categories")).toBeInTheDocument();
    expect(filter("Drafts and empty")).toBeInTheDocument();
    expect(filter("Pending photos")).toBeInTheDocument();
});

test("others are not offered them with nothing to find, unless one is on", () => {
    mount([]);
    expect(filter("My categories")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Contributions" })).not.toBeInTheDocument();

    cleanup();
    mount([], { filters: { mine: true } });

    expect(filter("My categories")).toBeChecked();
    expect(filter("Drafts and empty")).not.toBeInTheDocument();
});
