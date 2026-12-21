import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createRoot, createSignal } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { MediaLandmark, describeDistance } from "../../_models/Landmark";
import { Uuid } from "../../_models/Uuid";
import { ApiProvider, answering, failure } from "../../_testing/api";
import NearbyLandmarks from "./NearbyLandmarks";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const landmark = (id: string, title: string, distanceMeters = 40, bearingDegrees = 0) =>
    ({ id, title, distanceMeters, bearingDegrees }) satisfies MediaLandmark;

// each photo's landmarks and each landmark's summary, as the api answers them
let answerLandmarks: (mediaId: string) => unknown;
let answerSummary: (id: string) => unknown;

const mount = (first = "a") => {
    const asked = answering(path => {
        const media = /^media\/([^/]+)\/landmarks/.exec(path);
        const summary = /^landmarks\/([^/]+)\/summary/.exec(path);

        return media
            ? answerLandmarks(media[1] ?? "")
            : summary
              ? answerSummary(summary[1] ?? "")
              : failure(404);
    });

    const [active, setActive] = createRoot(() => createSignal<Uuid | undefined>(first as Uuid));

    render(() => (
        <ApiProvider>
            <NearbyLandmarks mediaId={active()} />
        </ApiProvider>
    ));

    return { asked, setActive };
};

const summaryOf = (title: string) => ({
    title,
    description: `${title}, described`,
    extract: `${title} is a thing that stands here.`,
    thumbnailUrl: "https://thumb.wikimedia.org/x.jpg",
    articleUrl: `https://en.wikipedia.org/wiki/${title}`
});

describe("what stands near where a photograph was taken", () => {
    test("lists the first three nearest first, and the rest behind more", async () => {
        answerLandmarks = () => [
            landmark("Q1", "Statue", 20),
            landmark("Q2", "Church", 60),
            landmark("Q3", "Tower", 90),
            landmark("Q4", "Bridge", 120),
            landmark("Q5", "Museum", 200)
        ];

        mount();

        const list = await screen.findByRole("list", { name: "Landmarks nearby" });
        expect([...list.querySelectorAll("li")].map(li => li.textContent)).toEqual([
            "Statue20 m N",
            "Church60 m N",
            "Tower90 m N"
        ]);

        fireEvent.click(screen.getByRole("button", { name: "2 more" }));

        expect(await screen.findByText("Museum")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /more/ })).toBeNull();
    });

    test("says nothing at all when there is nothing nearby", async () => {
        answerLandmarks = () => [];

        const { asked } = mount();

        await vi.waitFor(() => expect(asked).toContain("GET media/a/landmarks"));
        await Promise.resolve();
        expect(screen.queryByText("Nearby")).toBeNull();
    });

    test("opens a landmark to its overview, asking for it only then", async () => {
        answerLandmarks = () => [landmark("Q1", "Statue")];
        answerSummary = () => summaryOf("Statue");

        const { asked } = mount();

        const button = await screen.findByRole("button", { name: /Statue/ });
        expect(button).toHaveAttribute("aria-expanded", "false");
        expect(asked.some(a => a.includes("summary"))).toBe(false);

        fireEvent.click(button);

        expect(await screen.findByText("Statue is a thing that stands here.")).toBeInTheDocument();
        expect(button).toHaveAttribute("aria-expanded", "true");
        expect(asked).toContain("GET landmarks/Q1/summary");

        const more = screen.getByRole("link", { name: "Read more on Wikipedia" });
        expect(more).toHaveAttribute("href", "https://en.wikipedia.org/wiki/Statue");
        expect(more).toHaveAttribute("target", "_blank");

        // and closes again
        fireEvent.click(button);
        expect(screen.queryByText("Statue is a thing that stands here.")).toBeNull();
    });

    test("says when the overview could not be loaded", async () => {
        answerLandmarks = () => [landmark("Q1", "Statue")];
        answerSummary = () => failure(502);

        mount();

        fireEvent.click(await screen.findByRole("button", { name: /Statue/ }));

        expect(await screen.findByText("Could not load this from Wikipedia")).toBeInTheDocument();
    });

    test("starts the next photograph closed and short again", async () => {
        answerLandmarks = id =>
            id === "a"
                ? [1, 2, 3, 4].map(n => landmark(`Q${n}`, `A${n}`, n * 10))
                : [1, 2, 3, 4].map(n => landmark(`Q${n + 10}`, `B${n}`, n * 10));
        answerSummary = id => summaryOf(id);

        const { setActive } = mount();

        fireEvent.click(await screen.findByRole("button", { name: "1 more" }));
        fireEvent.click(screen.getByRole("button", { name: /A1/ }));
        expect(await screen.findByText("Q1 is a thing that stands here.")).toBeInTheDocument();

        setActive("b" as Uuid);

        expect(await screen.findByText("B1")).toBeInTheDocument();
        expect(screen.queryByText("B4")).toBeNull();
        expect(screen.getByRole("button", { name: "1 more" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /B1/ })).toHaveAttribute(
            "aria-expanded",
            "false"
        );
    });
});

describe("how far, and which way", () => {
    test.each([
        [0, "N"],
        [44, "NE"],
        [90, "E"],
        [181, "S"],
        [338, "N"],
        [-90, "W"]
    ])("a bearing of %d is %s", (bearing, point) => {
        expect(describeDistance(landmark("Q1", "x", 41.6, bearing))).toBe(`42 m ${point}`);
    });
});
