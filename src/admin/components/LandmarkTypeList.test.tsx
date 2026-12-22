import { cleanup, fireEvent, render, screen, within } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";

import { LandmarkType } from "../../_models/Landmark";
import { ApiProvider, answering, failure } from "../../_testing/api";
import LandmarkTypeList from "./LandmarkTypeList";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const type = (id: string, label: string | null, over: Partial<LandmarkType> = {}) =>
    ({
        id,
        label,
        landmarkCount: 1,
        hidden: false,
        hiddenByRule: false,
        hiddenOverride: null,
        gone: false,
        ...over
    }) satisfies LandmarkType;

// the types as saved, changed by each PUT the way the api would
let saved: LandmarkType[];
let failSaves: boolean;

const mount = () => {
    const asked = answering((path, init) => {
        if (path === "landmarks/types") {
            return saved;
        }

        const put = /^landmarks\/types\/(Q\d+)$/.exec(path);

        if (put && init?.method === "PUT") {
            if (failSaves) {
                return failure(500);
            }

            const { hidden } = JSON.parse(init.body as string) as { hidden: boolean | null };

            saved = saved.map(t =>
                t.id === put[1]
                    ? { ...t, hiddenOverride: hidden, hidden: hidden ?? t.hiddenByRule }
                    : t
            );

            return new Response(null, { status: 204 });
        }

        return failure(404);
    });

    render(() => (
        <ApiProvider>
            <LandmarkTypeList />
        </ApiProvider>
    ));

    return asked;
};

const names = async () =>
    within(await screen.findByRole("list", { name: "Landmark types" }))
        .getAllByRole("link")
        .map(a => a.textContent);

describe("reviewing the types of landmark", () => {
    test("lists each type in the order given, marking the gone ones", async () => {
        failSaves = false;
        saved = [
            type("Q1", "pub", { landmarkCount: 40, hidden: true, hiddenByRule: true }),
            type("Q2", "church", { landmarkCount: 12 }),
            type("Q3", null, { landmarkCount: 2, gone: true })
        ];

        mount();

        expect(await names()).toEqual(["pub", "church", "Q3"]);
        expect(screen.getByRole("link", { name: "pub" }).getAttribute("href")).toBe(
            "https://www.wikidata.org/wiki/Q1"
        );

        const gone = screen.getAllByText("gone");
        expect(gone).toHaveLength(1);
        expect(gone[0]?.closest("li")?.textContent).toContain("Q3");

        const pub = screen.getByRole<HTMLSelectElement>("combobox", { name: "Show or hide pub" });
        expect(pub.value).toBe("default");
        expect(within(pub).getByRole("option", { name: "Built-in: hidden" })).toBeTruthy();
    });

    test("choosing always show saves it and shows what was saved", async () => {
        failSaves = false;
        saved = [type("Q1", "pub", { hidden: true, hiddenByRule: true })];

        const asked = mount();

        const pub = await screen.findByRole<HTMLSelectElement>("combobox", {
            name: "Show or hide pub"
        });
        fireEvent.change(pub, { target: { value: "show" } });

        await vi.waitFor(() => expect(asked).toContain("PUT landmarks/types/Q1"));
        await vi.waitFor(() =>
            expect(asked.filter(a => a === "GET landmarks/types")).toHaveLength(2)
        );
        expect(saved[0]?.hiddenOverride).toBe(false);
        await vi.waitFor(() =>
            expect(
                screen.getByRole<HTMLSelectElement>("combobox", { name: "Show or hide pub" }).value
            ).toBe("show")
        );
    });

    test("going back to the built-in choice clears the override", async () => {
        failSaves = false;
        saved = [type("Q1", "pub", { hiddenOverride: true, hidden: true })];

        const asked = mount();

        const pub = await screen.findByRole("combobox", { name: "Show or hide pub" });
        fireEvent.change(pub, { target: { value: "default" } });

        await vi.waitFor(() => expect(asked).toContain("PUT landmarks/types/Q1"));
        await vi.waitFor(() => expect(saved[0]?.hiddenOverride).toBeNull());
    });

    test("the filter narrows the list by name or id", async () => {
        failSaves = false;
        saved = [type("Q1", "pub"), type("Q2", "church"), type("Q30", "public house")];

        mount();

        expect(await names()).toHaveLength(3);

        const search = screen.getByPlaceholderText("Find a type");
        fireEvent.input(search, { target: { value: "PUB" } });
        expect(await names()).toEqual(["pub", "public house"]);

        fireEvent.input(search, { target: { value: "q2" } });
        expect(await names()).toEqual(["church"]);
    });

    test("lists only the shown or only the hidden types, counting each", async () => {
        failSaves = false;
        saved = [
            type("Q1", "pub", { hidden: true, hiddenByRule: true }),
            type("Q2", "church"),
            type("Q3", "public house", { hiddenOverride: true, hidden: true }),
            type("Q4", "parish", { hiddenByRule: true, hiddenOverride: false })
        ];

        mount();

        expect(await names()).toHaveLength(4);

        fireEvent.click(screen.getByRole("radio", { name: "Hidden (2)" }));
        expect(await names()).toEqual(["pub", "public house"]);

        fireEvent.click(screen.getByRole("radio", { name: "Shown (2)" }));
        expect(await names()).toEqual(["church", "parish"]);

        // the counts follow the search, so each choice says what it would list
        fireEvent.input(screen.getByPlaceholderText("Find a type"), { target: { value: "pub" } });
        expect(await screen.findByRole("radio", { name: "Hidden (2)" })).toBeTruthy();
        expect(screen.getByRole("radio", { name: "Shown (0)" })).toBeTruthy();
        expect(await screen.findByText("No landmark types to list.")).toBeTruthy();

        fireEvent.click(screen.getByRole("radio", { name: "All (2)" }));
        expect(await names()).toEqual(["pub", "public house"]);
    });

    test("a failed save says so", async () => {
        failSaves = true;
        saved = [type("Q1", "pub")];

        mount();

        const pub = await screen.findByRole("combobox", { name: "Show or hide pub" });
        fireEvent.change(pub, { target: { value: "hide" } });

        expect((await screen.findByRole("alert")).textContent).toContain("Could not save");
    });

    test("a failed load says so", async () => {
        answering(() => failure(500));

        render(() => (
            <ApiProvider>
                <LandmarkTypeList />
            </ApiProvider>
        ));

        expect(await screen.findByText("Could not load the landmark types")).toBeTruthy();
    });
});
