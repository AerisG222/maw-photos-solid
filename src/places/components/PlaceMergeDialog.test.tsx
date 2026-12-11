import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";

import { Place, PlaceKindCity } from "../../_models/Place";
import { Uuid } from "../../_models/Uuid";

import { ApiProvider, answering } from "../../_testing/api";
import PlaceMergeDialog from "./PlaceMergeDialog";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const city = (id: string, name: string): Place => ({
    id: id as Uuid,
    parentId: null,
    kind: PlaceKindCity,
    name,
    slug: name.toLowerCase(),
    mediaCount: 3,
    ancestorNames: ["Massachusetts"],
    coverUrl: null,
    coverMediaId: null,
    childCount: 0
});

// the page is on Acton; Acton Center is the other city of the pair
const acton = city("acton", "Acton");
const actonCenter = city("acton-center", "Acton Center");

const open = () => {
    const sent: string[] = [];
    const asked = answering((path, init) => {
        if (init?.method === "POST") {
            sent.push(`${path} ${init.body as string}`);

            return {};
        }

        return [acton, actonCenter];
    });
    const onMerged = vi.fn();
    const onClose = vi.fn();

    render(() => (
        <ApiProvider>
            <PlaceMergeDialog place={acton} onClose={onClose} onMerged={onMerged} />
        </ApiProvider>
    ));

    return { sent, asked, onMerged, onClose };
};

const pick = async (name: string) => fireEvent.click(await screen.findByText(name));

const merge = () => fireEvent.click(screen.getByRole("button", { name: "Merge" }));

describe("merging places", () => {
    test("folds the place picked into the one the dialog was opened on, by default", async () => {
        const { sent, onMerged, onClose } = open();

        await pick("Acton Center");
        expect(screen.getByText(/will be deleted/).textContent).toBe(
            "Acton Center will be deleted."
        );

        merge();

        await vi.waitFor(() => expect(onMerged).toHaveBeenCalledWith(acton, actonCenter));
        expect(sent).toEqual(['places/acton/merge {"sourceId":"acton-center"}']);
        expect(onClose).toHaveBeenCalled();
    });

    test("folds the place the dialog was opened on into the one picked, when asked to", async () => {
        const { sent, onMerged } = open();

        fireEvent.click(screen.getByLabelText("Merge Acton into another place"));
        await pick("Acton Center");

        // says which one goes, and where the page will go with it
        expect(screen.getByText(/will be deleted/).textContent).toBe(
            "Acton will be deleted, and this page will move to Acton Center."
        );

        merge();

        await vi.waitFor(() => expect(onMerged).toHaveBeenCalledWith(actonCenter, acton));
        expect(sent).toEqual(['places/acton-center/merge {"sourceId":"acton"}']);
    });

    test("keeps the place picked when the direction changes", async () => {
        open();

        await pick("Acton Center");
        fireEvent.click(screen.getByLabelText("Merge Acton into another place"));

        expect(screen.getByRole("button", { name: "Merge" })).toBeEnabled();
        expect(screen.getByText(/will be deleted/).textContent).toBe(
            "Acton will be deleted, and this page will move to Acton Center."
        );
    });
});
