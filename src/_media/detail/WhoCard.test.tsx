import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createRoot, createSignal } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { DetectedFace } from "../../_models/DetectedFace";
import { Media } from "../../_models/Media";
import { Person } from "../../_models/Person";
import { Uuid } from "../../_models/Uuid";
import { WithRouter } from "../../_router/testing";
import { ApiProvider, answering, failure } from "../../_testing/api";
import WhoCard from "./WhoCard";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const id = (value: string) => value as unknown as Uuid;
const media = (value: string) => ({ id: id(value) }) as unknown as Media;

const face = (faceId: string, personId: string | null): DetectedFace => ({
    id: id(faceId),
    personId: personId === null ? null : id(personId),
    boxX: 0,
    boxY: 0,
    boxWidth: 0.1,
    boxHeight: 0.1
});

const person = (personId: string, name: string) =>
    ({
        id: id(personId),
        name,
        slug: personId,
        preferredFaceId: null,
        preferredFaceUrl: null,
        mediaCount: 1,
        isFavorite: false
    }) as Person;

const PEOPLE = [person("ann", "Ann"), person("bob", "Bob")];

// each photo's faces, as the api answers them - each test its own way
let answerFaces: (mediaId: string) => unknown;
let answerPeople: () => unknown = () => PEOPLE;

const mount = () => {
    answering(path => {
        const faces = /^media\/([^/]+)\/faces/.exec(path);

        if (faces) {
            return answerFaces(faces[1] ?? "");
        }

        return path.startsWith("persons") ? answerPeople() : failure(404);
    });

    const [active, setActive] = createRoot(() => createSignal(media("a")));

    render(() => (
        <ApiProvider>
            <WithRouter>
                <WhoCard activeMedia={active()} />
            </WithRouter>
        </ApiProvider>
    ));

    return { setActive };
};

afterEach(() => {
    answerPeople = () => PEOPLE;
});

describe("who is in a photograph", () => {
    test("names the people found, and counts the faces nobody has named", async () => {
        answerFaces = () => [face("f1", "ann"), face("f2", null), face("f3", null)];

        mount();

        expect(await screen.findByText("Ann")).toBeInTheDocument();
        expect(screen.queryByText("Bob")).toBeNull();
        expect(screen.getByText("2 faces not yet named")).toBeInTheDocument();
    });

    test("says so when nobody was found", async () => {
        answerFaces = () => [];

        mount();

        expect(await screen.findByText("Nobody was found in this photograph.")).toBeInTheDocument();
    });

    test("says it could not load them, and asks again when told to", async () => {
        let fail = true;
        answerFaces = () => (fail ? failure(500) : [face("f1", "bob")]);

        mount();

        expect(
            await screen.findByText("Could not load who is in this photograph")
        ).toBeInTheDocument();

        fail = false;
        fireEvent.click(screen.getByRole("button", { name: /try again/i }));

        expect(await screen.findByText("Bob")).toBeInTheDocument();
    });

    test("shows the next photograph's people, not the last one's", async () => {
        answerFaces = mediaId => (mediaId === "a" ? [face("f1", "ann")] : [face("f2", "bob")]);

        const { setActive } = mount();
        expect(await screen.findByText("Ann")).toBeInTheDocument();

        setActive(media("b"));

        expect(await screen.findByText("Bob")).toBeInTheDocument();
        expect(screen.queryByText("Ann")).toBeNull();
    });
});
