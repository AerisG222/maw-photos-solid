import { Errored, Loading } from "solid-js";
import type { JSX } from "@solidjs/web";
import { useQueryClient } from "@tanstack/solid-query";

import ErrorMessage from "../error/ErrorMessage";

interface Props {
    // what the reader was trying to do, e.g. "Could not load statistics"
    errorTitle: string;
    skeleton?: JSX.Element;
    /*
       What, changing, brings the skeleton back - the year being looked at, say.
       Left out, a change keeps the last answer on screen until the next lands.
    */
    on?: unknown;
    children: JSX.Element;
}

/*
   Loading and failed, for a region whose queries are read straight from
   solid-query - see the note in `_contexts/api/_queryHooks.ts`.

   The region says nothing about what it waits on. Its reads do: a first answer
   still on its way holds the skeleton, and a query that failed with nothing to
   show throws to here. Once the region has drawn, a refetch keeps it on screen
   rather than bringing the skeleton back.

   It keeps no list of queries - AsyncBoundary, before it, did - so retry asks
   again for the one whose failure it caught. Empty is the region's own
   `<Show>`, read from the data once it is there.
*/
const QueryBoundary = (props: Props) => {
    const queryClient = useQueryClient();

    /*
       Asks again for the query that failed - found by the error the boundary
       caught, so nothing else is refetched - and lets the region read again,
       which then waits on that answer instead of throwing the old failure.
    */
    const retry = (error: unknown, reset: () => void) => {
        void queryClient.refetchQueries({ predicate: query => query.state.error === error });

        reset();
    };

    return (
        <Errored
            fallback={(error, reset) => (
                <ErrorMessage
                    title={props.errorTitle}
                    error={error()}
                    onRetry={() => retry(error(), reset)}
                />
            )}
        >
            <Loading fallback={props.skeleton} on={props.on}>
                {props.children}
            </Loading>
        </Errored>
    );
};

export default QueryBoundary;
