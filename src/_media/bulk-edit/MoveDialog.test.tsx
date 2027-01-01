import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";

import { AuthContext } from "../../_contexts/AuthContext";
import { id, refusal } from "../../_testing/access";
import { ApiProvider } from "../../_testing/api";
import { managed, servingSharing, signedInAs } from "../../_testing/sharing";
import MoveDialog from "./MoveDialog";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const mount = (admin: boolean, write?: () => unknown) => {
    const onMoved = vi.fn();
    const written = servingSharing(
        {
            "categories/managed": [
                managed(),
                managed({ id: id("beach"), name: "Beach", year: 2026 }),
                managed({
                    id: id("draft"),
                    name: "Draft",
                    year: 2026,
                    ownerId: id("max"),
                    mediaCount: 0
                })
            ],
            "categories/years": [2027, 2026],
            "categories/years/2026": [
                {
                    id: id("lake"),
                    name: "Lake",
                    year: 2026,
                    effectiveDate: "2026-01-02",
                    modified: "2026-01-02"
                }
            ]
        },
        write
    );

    render(() => (
        <ApiProvider>
            <AuthContext value={signedInAs("anna", [], admin)}>
                <MoveDialog
                    category={{ id: id("hike"), name: "Hike", year: 2027 }}
                    mediaIds={[id("1"), id("2")]}
                    onMoved={onMoved}
                    onClose={() => undefined}
                />
            </AuthContext>
        </ApiProvider>
    ));

    return { written, onMoved };
};

const offered = () => screen.getAllByRole("option").map(o => o.textContent);

const pick = async (label: string, value: string) =>
    fireEvent.change(await screen.findByLabelText(label), { target: { value } });

test("an owner moves photos to another category of theirs", async () => {
    const { written, onMoved } = mount(false);

    await screen.findByRole("option", { name: "Beach (2026)" });
    expect(offered()).toEqual(["Choose a category", "Beach (2026)"]);
    expect(screen.getByRole("button", { name: "Move 2 media items" })).toBeDisabled();

    await pick("Category", id("beach"));
    await waitFor(() =>
        expect(screen.getByRole("button", { name: "Move 2 media items" })).toBeEnabled()
    );
    fireEvent.click(screen.getByRole("button", { name: "Move 2 media items" }));

    await waitFor(() => expect(onMoved).toHaveBeenCalled());
    expect(written).toEqual([
        [
            `POST categories/${id("hike")}/media/move`,
            { mediaIds: [id("1"), id("2")], categoryId: id("beach") }
        ]
    ]);
});

test("an admin has every category, a year at a time", async () => {
    mount(true);

    await screen.findByRole("option", { name: "2026" });
    await pick("Year", "2026");

    await screen.findByRole("option", { name: "Lake" });
    expect(offered()).toEqual(["2027", "2026", "Choose a category", "Beach", "Draft", "Lake"]);
});

test("says why they were not moved", async () => {
    const { onMoved } = mount(false, () => refusal(409, "Only for some groups."));

    await screen.findByRole("option", { name: "Beach (2026)" });
    await pick("Category", id("beach"));
    await waitFor(() =>
        expect(screen.getByRole("button", { name: "Move 2 media items" })).toBeEnabled()
    );
    fireEvent.click(screen.getByRole("button", { name: "Move 2 media items" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Only for some groups.");
    expect(onMoved).not.toHaveBeenCalled();
});
