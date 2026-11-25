import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import ClanNameDialog from "./ClanNameDialog";

afterEach(cleanup);

const mount = () => {
    const [open, setOpen] = createSignal(true);
    const [initialName, setInitialName] = createSignal("Morano");
    const onSubmit = vi.fn();

    render(() => (
        <ClanNameDialog
            open={open()}
            title="Rename"
            submitLabel="Save"
            initialName={initialName()}
            pending={false}
            error={undefined}
            onSubmit={onSubmit}
            onCancel={() => setOpen(false)}
        />
    ));

    const box = () => screen.getByPlaceholderText<HTMLInputElement>("Clan Name");

    return { setOpen, setInitialName, onSubmit, box };
};

describe("naming a clan", () => {
    // Kobalte's dialog focuses its first field on open; this dialog once did it by hand
    test("puts the cursor in the name as it opens, not on the dialog", async () => {
        const { box } = mount();

        await vi.waitFor(() => expect(document.activeElement).toBe(box()));
    });

    test("starts from the name it is given, and saves what was typed", () => {
        const { box, onSubmit } = mount();

        expect(box().value).toBe("Morano");

        fireEvent.input(box(), { target: { value: "  The Moranos " } });
        fireEvent.click(screen.getByRole("button", { name: "Save" }));

        expect(onSubmit).toHaveBeenCalledWith("The Moranos");
    });

    test("starts again from the given name each time it opens", () => {
        const { box, setOpen, setInitialName } = mount();

        fireEvent.input(box(), { target: { value: "half typed" } });
        setOpen(false);
        flush();

        setInitialName("Smith");
        setOpen(true);
        flush();

        expect(box().value).toBe("Smith");
    });
});
