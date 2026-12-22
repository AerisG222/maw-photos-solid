import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, expect, test } from "vitest";

import { VisualEffectsProvider } from "../contexts/VisualEffectsContext";
import EffectsCard from "./EffectsCard";

afterEach(cleanup);

test("every slider is named, and each has its own way back", () => {
    render(() => (
        <VisualEffectsProvider>
            <EffectsCard />
        </VisualEffectsProvider>
    ));

    const names = [
        "Grayscale",
        "Brightness",
        "Contrast",
        "Blur",
        "Sepia",
        "Saturation",
        "Invert",
        "Hue-Rotate"
    ];

    expect(screen.getAllByRole("slider")).toHaveLength(names.length);

    for (const name of names) {
        const slider = screen.getByRole<HTMLInputElement>("slider", { name });
        const before = slider.value;

        // nothing to reset yet
        expect(screen.queryByRole("button", { name: `Reset ${name}` })).toBeNull();

        fireEvent.input(slider, { target: { value: "7" } });
        flush();
        expect(slider.value).toBe("7");

        fireEvent.click(screen.getByRole("button", { name: `Reset ${name}` }));
        flush();
        expect(slider.value).toBe(before);
    }
});
