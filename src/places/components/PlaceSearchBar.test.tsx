import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import PlaceSearchBar from "./PlaceSearchBar";

afterEach(cleanup);

const mount = (initial: string) => {
    const [search, setSearch] = createSignal(initial);
    const onSearch = vi.fn();

    render(() => <PlaceSearchBar search={search()} onSearch={onSearch} />);

    return { setSearch, onSearch, box: screen.getByRole<HTMLInputElement>("textbox") };
};

describe("the place search box", () => {
    test("starts with the term in the address", () => {
        const { box } = mount("zhuhai");

        expect(box.value).toBe("zhuhai");
    });

    test("is edited by typing, and searches for what was typed", () => {
        const { box, onSearch } = mount("zhuhai");

        fireEvent.input(box, { target: { value: "  macau " } });
        fireEvent.keyDown(box, { key: "Enter" });

        expect(box.value).toBe("  macau ");
        expect(onSearch).toHaveBeenCalledWith("macau");
    });

    test("follows the address when it changes - a link back to another search", () => {
        const { box, setSearch } = mount("zhuhai");

        fireEvent.input(box, { target: { value: "half typed" } });
        setSearch("lisbon");
        flush();

        expect(box.value).toBe("lisbon");
    });
});
