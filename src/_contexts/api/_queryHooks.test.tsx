import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@solidjs/testing-library";
import { Loading } from "solid-js";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";

import { useQueries, useQuery } from "./_queryHooks";

/*
   Against the real solid-query, not a mock: what is under test is how its
   `data` reads behave inside Solid 2's boundaries.
*/
describe("the query hooks the contexts use", () => {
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
