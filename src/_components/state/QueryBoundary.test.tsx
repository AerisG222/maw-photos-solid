import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/solid-query";
import { afterEach, describe, expect, test } from "vitest";

import QueryBoundary from "./QueryBoundary";

/*
   Against the real solid-query: what is under test is how a region that reads
   `data` straight from it behaves inside the boundary.
*/
afterEach(cleanup);

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

// a fetch the test answers when it chooses
const deferred = <T,>() => {
    let resolve!: (value: T) => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });

    return { promise, resolve, reject };
};

describe("a region reading its queries directly", () => {
    test("shows the skeleton until the first answer, then the answer", async () => {
        const answer = deferred<number>();

        const Region = () => {
            const query = useQuery(() => ({ queryKey: ["n"], queryFn: () => answer.promise }));

            return <p>answer {query.data}</p>;
        };

        // made once: a prop is read each time it is asked for, and each read would make another
        const queryClient = client();

        render(() => (
            <QueryClientProvider client={queryClient}>
                <QueryBoundary errorTitle="Could not load" skeleton={<p>skeleton</p>}>
                    <Region />
                </QueryBoundary>
            </QueryClientProvider>
        ));

        expect(screen.getByText("skeleton")).toBeInTheDocument();

        answer.resolve(42);

        expect(await screen.findByText("answer 42")).toBeInTheDocument();
    });

    test("says what failed, and a retry asks again", async () => {
        let attempt = 0;

        const Region = () => {
            const query = useQuery(() => ({
                queryKey: ["flaky"],
                queryFn: () => {
                    attempt++;

                    return attempt === 1
                        ? Promise.reject(new Error("down"))
                        : Promise.resolve("back");
                }
            }));

            return <p>it is {query.data}</p>;
        };

        // made once: a prop is read each time it is asked for, and each read would make another
        const queryClient = client();

        render(() => (
            <QueryClientProvider client={queryClient}>
                <QueryBoundary errorTitle="Could not load the thing" skeleton={<p>skeleton</p>}>
                    <Region />
                </QueryBoundary>
            </QueryClientProvider>
        ));

        expect(await screen.findByText("Could not load the thing")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button"));

        expect(await screen.findByText("it is back")).toBeInTheDocument();
        expect(attempt).toBe(2);
    });

    test("brings the skeleton back for what `on` names, and only that", async () => {
        const [key, setKey] = createSignal(1);
        const answers = new Map<number, ReturnType<typeof deferred<string>>>();
        const answerFor = (n: number) => {
            if (!answers.has(n)) {
                answers.set(n, deferred<string>());
            }

            return answers.get(n)!;
        };

        const Region = () => {
            const query = useQuery(() => ({
                queryKey: ["year", key()],
                queryFn: ({ queryKey }) => answerFor(queryKey[1] as number).promise
            }));

            return <p>{query.data}</p>;
        };

        // made once: a prop is read each time it is asked for, and each read would make another
        const queryClient = client();

        render(() => (
            <QueryClientProvider client={queryClient}>
                <QueryBoundary errorTitle="Could not load" skeleton={<p>skeleton</p>} on={key()}>
                    <Region />
                </QueryBoundary>
            </QueryClientProvider>
        ));

        answerFor(1).resolve("first");
        expect(await screen.findByText("first")).toBeInTheDocument();

        setKey(2);
        flush();
        await waitFor(() => expect(screen.getByText("skeleton")).toBeInTheDocument());

        answerFor(2).resolve("second");
        expect(await screen.findByText("second")).toBeInTheDocument();
    });
});
