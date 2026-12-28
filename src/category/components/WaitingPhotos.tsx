import { Component, For, createMemo, useContext } from "solid-js";

import { AuthContext } from "../../_contexts/AuthContext";
import { Submission, batchSubmissions, isWaitingFor } from "../../_models/Submission";

import SubmissionBatchCard from "./SubmissionBatchCard";

// photos waiting to go into one category, for whoever decides about them. By who added them
const WaitingPhotos: Component<{ submissions: Submission[] }> = props => {
    const [auth] = useContext(AuthContext);
    const batches = createMemo(() => batchSubmissions(props.submissions));
    // an admin may decide in anybody's category, but one with an owner has somebody who will
    const isForReader = () => props.submissions.some(s => isWaitingFor(s, auth.accountStatus));

    return (
        <>
            <p class="text-sm text-muted">
                {isForReader()
                    ? "Waiting for you. Nobody it is shared with sees these until you decide."
                    : "Waiting for its owner to decide. As an admin you can as well."}
            </p>
            <For each={batches()} keyed={b => b.id}>
                {batch => <SubmissionBatchCard batch={batch()} />}
            </For>
        </>
    );
};

export default WaitingPhotos;
