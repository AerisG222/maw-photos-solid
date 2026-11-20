import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { For } from "solid-js";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { afterEach, describe, expect, test, vi } from "vitest";

import { FullscreenProvider } from "../_contexts/FullscreenContext";
import { useQuery } from "../_contexts/api/_queryHooks";
import { Person } from "../_models/Person";
import { Uuid } from "../_models/Uuid";
import GridView from "./Grid";
import { ListingSettingsContext } from "../_contexts/settings/ListingSettingsContext";
import { AreaSettingsContext } from "../_contexts/settings/AreaSettingsContext";
import { PeopleContext } from "../_contexts/api/PeopleContext";
import { ClansContext } from "../_contexts/api/ClansContext";

// the cards, the clans and the toolbar are theirs to test; what is listed is this screen's
vi.mock("./components/PersonCard", () => ({
    default: (props: { person: Person }) => <div data-testid="person">{props.person.name}</div>
}));
vi.mock("./components/ClanSection", () => ({ default: () => null }));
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
const areaSettings = [{}, { setPeopleFavoritesOnly: () => undefined }] as never;

const idle = () => ({ isPending: false, error: null, mutate: vi.fn(), reset: vi.fn() });

// the people, from a fetch each test answers its own way - through the hooks the contexts use
let fetchPeople: () => Promise<Person[]>;

const peopleService = {
    peopleQuery: () =>
        useQuery(() => ({ queryKey: ["people"], queryFn: () => fetchPeople(), retry: false })),
    setIsFavoriteMutation: idle()
} as never;
const clansService = {
    clansQuery: () => ({ isSuccess: true, data: [] }),
    createClanMutation: idle(),
    renameClanMutation: idle(),
    setClanPersonsMutation: idle(),
    deleteClanMutation: idle()
} as never;

afterEach(cleanup);

const person = (name: string) =>
    ({ id: name as Uuid, name, isFavorite: false, mediaCount: 1 }) as unknown as Person;

const mount = () => {
    const queryClient = new QueryClient();

    render(() => (
        <QueryClientProvider client={queryClient}>
            <ListingSettingsContext value={listingSettings}>
                <AreaSettingsContext value={areaSettings}>
                    <PeopleContext value={peopleService}>
                        <ClansContext value={clansService}>
                            <FullscreenProvider>
                                <GridView />
                            </FullscreenProvider>
                        </ClansContext>
                    </PeopleContext>
                </AreaSettingsContext>
            </ListingSettingsContext>
        </QueryClientProvider>
    ));
};

const listed = () => screen.queryAllByTestId("person").map(card => card.textContent);

describe("the people grid", () => {
    test("waits for the people, then lists them, narrowed by name as it is typed", async () => {
        let answer!: (people: Person[]) => void;
        fetchPeople = () => new Promise(resolve => (answer = resolve));

        mount();

        expect(listed()).toEqual([]);

        answer([person("Ann"), person("Bob")]);

        expect(await screen.findByText("Bob")).toBeInTheDocument();
        expect(listed()).toEqual(["Ann", "Bob"]);

        fireEvent.input(screen.getByRole("textbox", { name: "Filter by Name" }), {
            target: { value: "bo" }
        });

        expect(listed()).toEqual(["Bob"]);
    });

    test("says it could not load them, and tries again when asked", async () => {
        let attempts = 0;
        fetchPeople = () => {
            attempts++;

            return attempts === 1
                ? Promise.reject(new Error("down"))
                : Promise.resolve([person("Cy")]);
        };

        mount();

        expect(await screen.findByText("Could not load people")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /try again/i }));

        expect(await screen.findByText("Cy")).toBeInTheDocument();
    });
});
