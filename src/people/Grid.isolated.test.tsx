import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { For } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { FullscreenProvider } from "../_contexts/FullscreenContext";
import { Person } from "../_models/Person";
import { Uuid } from "../_models/Uuid";
import GridView from "./Grid";
import { ListingSettingsContext } from "../_contexts/settings/ListingSettingsContext";
import { AreaSettingsContext } from "../_contexts/settings/AreaSettingsContext";
import { ApiProvider, answering, failure } from "../_testing/api";

// the cards, the clans and the toolbar are theirs to test; what is listed is this screen's
vi.mock("./components/PersonCard", () => ({
    default: (props: { person: Person }) => <div data-testid="person">{props.person.name}</div>
}));
vi.mock("./components/ClanSection", () => ({
    default: (props: { onEditMembers: (clan: unknown) => void }) => (
        <button onClick={() => props.onEditMembers({ id: "kids", name: "the kids", members: [] })}>
            edit clan
        </button>
    )
}));
vi.mock("./components/Toolbar", () => ({ default: () => <nav /> }));
vi.mock("../_components/filters/FilterMenu", () => ({ default: () => null }));
vi.mock("../_components/listing/ListingSurface", () => ({
    default: (props: { items: Person[]; children: (item: Person, index: number) => unknown }) => (
        <For each={props.items}>{item => props.children(item, 0) as never}</For>
    )
}));
vi.mock("@tanstack/solid-router", async importOriginal => ({
    ...(await importOriginal<typeof import("@tanstack/solid-router")>()),
    getRouteApi: () => ({ useSearch: () => () => ({}) })
}));
vi.mock("../_media/services/_navigation", () => ({ useGoTo: () => () => undefined }));
const listingSettings = [{ peopleSort: "name", labels: { people: true } }] as never;
const areaSettings = [{}, { updateArea: () => undefined }] as never;

// the people, as the API answers them - each test its own way; there are no clans
let fetchPeople: () => unknown;

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const person = (name: string) =>
    ({ id: name as Uuid, name, isFavorite: false, mediaCount: 1 }) as unknown as Person;

const mount = () => {
    answering(path => (path === "persons" ? fetchPeople() : path === "clans" ? [] : failure(404)));

    render(() => (
        <ApiProvider>
            <ListingSettingsContext value={listingSettings}>
                <AreaSettingsContext value={areaSettings}>
                    <FullscreenProvider>
                        <GridView />
                    </FullscreenProvider>
                </AreaSettingsContext>
            </ListingSettingsContext>
        </ApiProvider>
    ));
};

const listed = () => screen.queryAllByTestId("person").map(card => card.textContent);

describe("the people grid", () => {
    test("waits for the people, then lists them, narrowed by name as it is typed", async () => {
        let answer: ((people: Person[]) => void) | undefined;
        fetchPeople = () => new Promise(resolve => (answer = resolve));

        mount();

        await vi.waitFor(() => expect(answer).toBeDefined());
        expect(listed()).toEqual([]);

        answer!([person("Ann"), person("Bob")]);

        expect(await screen.findByText("Bob")).toBeInTheDocument();
        expect(listed()).toEqual(["Ann", "Bob"]);

        fireEvent.input(screen.getByRole("textbox", { name: "Filter by Name" }), {
            target: { value: "bo" }
        });

        expect(listed()).toEqual(["Bob"]);
    });

    test("says it could not load them, and tries again when asked", async () => {
        let attempts = 0;
        fetchPeople = () => (++attempts === 1 ? failure() : [person("Cy")]);

        mount();

        expect(await screen.findByText("Could not load people")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /try again/i }));

        expect(await screen.findByText("Cy")).toBeInTheDocument();
    });

    test("says when a clan's people could not be saved, and forgets it on the way out", async () => {
        fetchPeople = () => [person("Ann")];
        mount();

        fireEvent.click(await screen.findByText("edit clan"));
        fireEvent.click(await screen.findByRole("button", { name: "Save People" }));

        expect(await screen.findByRole("alert")).toHaveTextContent(/could not be saved/);

        fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
        fireEvent.click(await screen.findByText("edit clan"));

        expect(await screen.findByRole("button", { name: "Save People" })).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
});
