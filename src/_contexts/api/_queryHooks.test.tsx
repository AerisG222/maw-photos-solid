import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@solidjs/testing-library";
import { Loading, createMemo, createRoot, createSignal, flush } from "solid-js";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";

import QueryBoundary from "../../_components/state/QueryBoundary";
import { awaitQueries, suspending, useQueries, useQuery } from "./_queryHooks";

/*
   Against the real solid-query, not a mock: what is under test is how its
   `data` reads behave inside Solid 2's boundaries.
*/
describe("the query hooks the API hooks are built on", () => {
    it("reads a switched-off query's data as undefined rather than holding the screen", async () => {
        const Answer = () => {
            const answer = useQuery(() => ({
                queryKey: ["answer"],
                queryFn: () => Promise.resolve(42)
            }));
            const off = useQuery(() => ({
                queryKey: ["off"],
                queryFn: () => Promise.resolve(["never asked"]),
                enabled: false
            }));

            return (
                <p>
                    {answer.isSuccess
                        ? `answer ${String(answer.data)}, off ${String(off.data?.length ?? "none")}`
                        : "waiting"}
                </p>
            );
        };

        render(() => (
            <QueryClientProvider client={new QueryClient()}>
                <Loading fallback={<p>fallback</p>}>
                    <Answer />
                </Loading>
            </QueryClientProvider>
        ));

        await waitFor(() => expect(screen.getByText("answer 42, off none")).toBeTruthy());
    });

    it("keeps a list of queries reactive as it grows", async () => {
        const Years = () => {
            const years = useQuery(() => ({
                queryKey: ["years"],
                queryFn: () => Promise.resolve([2020, 2021])
            }));
            const all = useQueries(() => ({
                queries: (years.data ?? []).map(year => ({
                    queryKey: ["year", year],
                    queryFn: () => Promise.resolve({ year })
                }))
            }));
            const ready = () => all.length > 0 && !all.some(result => result.isPending);

            return (
                <p>
                    {ready()
                        ? `years ${all.map(result => result.data?.year).join(",")}`
                        : "waiting"}
                </p>
            );
        };

        render(() => (
            <QueryClientProvider client={new QueryClient()}>
                <Years />
            </QueryClientProvider>
        ));

        await waitFor(() => expect(screen.getByText("years 2020,2021")).toBeTruthy());
    });
});

describe("a settled query handed to a region under a QueryBoundary", () => {
    const wait = () => new Promise(resolve => setTimeout(resolve, 10));

    it("waits on the first answer, and with show-latest a refetch holds nothing written meanwhile", async () => {
        let asked = 0;
        let answerRefetch!: () => void;
        const queryClient = new QueryClient();
        const [filter, setFilter] = createRoot(() => createSignal(""));

        const Region = () => {
            const names = suspending(
                useQuery(() => ({
                    queryKey: ["names"],
                    queryFn: () => {
                        asked++;

                        return asked === 1
                            ? Promise.resolve(["ann", "bob"])
                            : new Promise<string[]>(resolve => {
                                  answerRefetch = () => resolve(["ann", "bob", "bea"]);
                              });
                    }
                })),
                { whileRefetching: "show-latest" }
            );
            const shown = createMemo(() => names.data.filter(name => name.includes(filter())));

            return <p data-testid="names">{shown().join(",")}</p>;
        };

        render(() => (
            <QueryClientProvider client={queryClient}>
                <QueryBoundary errorTitle="Could not load names" skeleton={<p>skeleton</p>}>
                    <Region />
                </QueryBoundary>
            </QueryClientProvider>
        ));

        expect(screen.getByText("skeleton")).toBeTruthy();
        await screen.findByText("ann,bob");

        void queryClient.invalidateQueries({ queryKey: ["names"] });
        await wait();

        // typed while the people are being asked for again - after a favorite, say
        setFilter("b");
        flush();
        expect(screen.getByTestId("names").textContent).toBe("bob");

        answerRefetch();
        await waitFor(() => expect(screen.getByTestId("names").textContent).toBe("bob,bea"));
    });

    it("throws a failure with nothing to show to the boundary", async () => {
        const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

        const Region = () => {
            const names = suspending(
                useQuery(() => ({
                    queryKey: ["down"],
                    queryFn: () => Promise.reject<string[]>(new Error("down"))
                }))
            );

            return <p>{names.data.join(",")}</p>;
        };

        render(() => (
            <QueryClientProvider client={queryClient}>
                <QueryBoundary errorTitle="Could not load names" skeleton={<p>skeleton</p>}>
                    <Region />
                </QueryBoundary>
            </QueryClientProvider>
        ));

        expect(await screen.findByText("Could not load names")).toBeTruthy();
    });
});

describe("a region under a QueryBoundary whose query changes key", () => {
    it("shows the skeleton for the new key where the boundary names it", async () => {
        const [level, setLevel] = createRoot(() => createSignal("top"));
        const answers = new Map<string, (names: string[]) => void>();
        const queryClient = new QueryClient();

        const Region = () => {
            const names = suspending(
                useQuery(() => ({
                    queryKey: ["level", level()],
                    queryFn: ({ queryKey }) =>
                        new Promise<string[]>(resolve => answers.set(queryKey[1]!, resolve))
                }))
            );

            return <p data-testid="level">{names.data.join(",")}</p>;
        };

        render(() => (
            <QueryClientProvider client={queryClient}>
                <QueryBoundary errorTitle="Could not load" skeleton={<p>skeleton</p>} on={level()}>
                    <Region />
                </QueryBoundary>
            </QueryClientProvider>
        ));

        await waitFor(() => expect(answers.has("top")).toBe(true));
        answers.get("top")!(["france", "spain"]);
        await screen.findByText("france,spain");

        // drilling in: the skeleton, not the level just left
        setLevel("france");
        flush();
        await waitFor(() => expect(screen.getByText("skeleton")).toBeTruthy());

        await waitFor(() => expect(answers.has("france")).toBe(true));
        answers.get("france")!(["paris"]);
        await screen.findByText("paris");
    });
});

describe("the settled hooks during a refetch", () => {
    it("hold nothing written meanwhile - a filter typed while a favorite refetches the list", async () => {
        let asked = 0;
        let answerRefetch!: () => void;
        const queryClient = new QueryClient();
        const [filter, setFilter] = createRoot(() => createSignal(""));

        const List = () => {
            const names = useQuery(() => ({
                queryKey: ["listed"],
                queryFn: () => {
                    asked++;

                    return asked === 1
                        ? Promise.resolve(["ann", "bob"])
                        : new Promise<string[]>(resolve => {
                              answerRefetch = () => resolve(["ann", "bob", "bea"]);
                          });
                }
            }));
            const shown = createMemo(() =>
                (names.data ?? []).filter(name => name.includes(filter()))
            );

            return <p data-testid="listed">{shown().join(",")}</p>;
        };

        render(() => (
            <QueryClientProvider client={queryClient}>
                <List />
            </QueryClientProvider>
        ));

        await screen.findByText("ann,bob");

        void queryClient.invalidateQueries({ queryKey: ["listed"] });
        await new Promise(resolve => setTimeout(resolve, 10));

        setFilter("b");
        flush();
        expect(screen.getByTestId("listed").textContent).toBe("bob");

        answerRefetch();
        await waitFor(() => expect(screen.getByTestId("listed").textContent).toBe("bob,bea"));
    });
});

describe("awaiting queries for a region that reads something else", () => {
    it("waits on a query that is switched on, and skips one that is not", async () => {
        const queryClient = new QueryClient();
        let answer!: (names: string[]) => void;

        const Region = () => {
            const names = useQuery(() => ({
                queryKey: ["awaited"],
                queryFn: () => new Promise<string[]>(resolve => (answer = resolve))
            }));
            // an id never produced - reading this one would wait for good
            const off = useQuery(() => ({
                queryKey: ["off"],
                queryFn: () => Promise.resolve("never"),
                enabled: false
            }));

            return (
                <>
                    {awaitQueries([names, off])}
                    <p>content</p>
                </>
            );
        };

        render(() => (
            <QueryClientProvider client={queryClient}>
                <QueryBoundary errorTitle="Could not load names" skeleton={<p>skeleton</p>}>
                    <Region />
                </QueryBoundary>
            </QueryClientProvider>
        ));

        expect(screen.getByText("skeleton")).toBeTruthy();

        answer(["ann"]);

        expect(await screen.findByText("content")).toBeTruthy();
        expect(screen.queryByText("skeleton")).toBeNull();
    });
});
