import { Match, ParentComponent, Switch, useContext } from "solid-js";
import { useQuery } from "../../_contexts/api/_queryHooks";

import { AuthContext } from "../../_contexts/AuthContext";
import { accountStatusQueryOptions, scalesQueryOptions } from "../../_contexts/api/_configQueries";

import Loading from "../loading/Loading";
import ErrorMessage from "../error/ErrorMessage";

/*
   Holds the application until what every screen needs has arrived: the image
   sizes, and the account's status. Somebody signed out has neither to wait for,
   and is let through to the sign-in page.

   "Still loading" and "failed" are told apart - when this was a single boolean,
   either query failing left the app on a spinner forever, with no message and no
   way out short of a reload.
*/
const BootGate: ParentComponent = props => {
    const [auth, { getToken }] = useContext(AuthContext);

    const scales = useQuery(() => ({
        ...scalesQueryOptions(getToken),
        enabled: auth.isLoggedIn
    }));

    // shared with the router, whose guards ask the same question before a screen exists
    const accountStatus = useQuery(() => ({
        ...accountStatusQueryOptions(getToken),
        enabled: auth.isLoggedIn
    }));

    const state = () => {
        if (!auth.isLoggedIn) {
            return "ready";
        }

        if (scales.isError || accountStatus.isError) {
            return "error";
        }

        return scales.isSuccess && accountStatus.isSuccess ? "ready" : "loading";
    };

    const retry = () => {
        void scales.refetch();
        void accountStatus.refetch();
    };

    return (
        <Switch fallback={<Loading />}>
            <Match when={state() === "ready"}>{props.children}</Match>
            <Match when={state() === "error"}>
                <ErrorMessage
                    title="MaW Photos could not finish loading"
                    error={scales.error ?? accountStatus.error}
                    onRetry={retry}
                />
            </Match>
        </Switch>
    );
};

export default BootGate;
