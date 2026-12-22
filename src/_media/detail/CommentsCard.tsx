import { Component, For, Show, createEffect, createMemo, createSignal } from "solid-js";

import { describeError } from "../../_contexts/api/ApiError";
import { suspending } from "../../_contexts/api/_queryHooks";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { useAddComment, useComments } from "../../_contexts/api/media";
import { Category } from "../../_models/Category";
import { Media } from "../../_models/Media";

import Loading from "../../_components/loading/Loading";
import QueryBoundary from "../../_components/state/QueryBoundary";

interface Props {
    activeCategory: Category | undefined;
    activeMedia: Media | undefined;
}

const CommentsCard: Component<Props> = props => {
    const addCommentMutation = useAddComment();
    /*
       What is typed, for this photo: empty again on stepping to another one,
       so a half-written comment is never posted beneath the wrong photo.
    */
    const [commentText, setCommentText] = createSignal(() => {
        void props.activeMedia?.id;

        return "";
    });

    const mediaId = () => props.activeMedia!.id;
    // read under the boundary below: the first answer waits there, a failure throws to it
    const comments = suspending(useComments(mediaId));

    // a refusal belongs to the photo it was about
    createEffect(
        createMemo(() => props.activeMedia?.id),
        () => addCommentMutation.reset(),
        { defer: true }
    );

    const clearComment = (evt: Event) => {
        evt.preventDefault();

        addCommentMutation.reset();
        setCommentText("");
    };

    const saveComment = (evt: Event) => {
        evt.preventDefault();

        if (commentText()) {
            const req = {
                mediaId: props.activeMedia!.id,
                comment: commentText()
            };

            afterSuccess(addCommentMutation.mutate(req), () => {
                void comments.refetch();
                setCommentText("");
            });
        }
    };

    return (
        <>
            {/* the list alone: what is being typed stays put while it loads, or fails */}
            <QueryBoundary
                errorTitle="Could not load the comments"
                skeleton={<Loading />}
                on={mediaId()}
            >
                <div>
                    <For each={comments.data}>
                        {comment => (
                            <div class="mb-2">
                                <div class="flex w-full">
                                    <span class="text-xs">{comment.createdBy}</span>

                                    <span class="grow" />

                                    <time
                                        class="text-xs text-muted"
                                        datetime={comment.created.toISOString()}
                                    >
                                        {comment.created.toDateString()}
                                    </time>
                                </div>
                                <div class="text-sm bg-base-200 w-full px-2">{comment.body}</div>
                            </div>
                        )}
                    </For>
                </div>
            </QueryBoundary>

            <form class="mt-4">
                <textarea
                    class="textarea w-full"
                    placeholder="Comment"
                    onInput={evt => setCommentText(evt.currentTarget.value)}
                    value={commentText()}
                />
                <div class="flex gap-4 mt-2">
                    <button
                        class="btn btn-sm btn-outline btn-primary"
                        onClick={saveComment}
                        disabled={!commentText()}
                    >
                        Save
                    </button>
                    <button class="btn btn-sm btn-outline btn-error" onClick={clearComment}>
                        Cancel
                    </button>
                </div>

                <Show when={addCommentMutation.error}>
                    <p class="text-sm text-error mt-2" role="alert">
                        That comment could not be saved. {describeError(addCommentMutation.error)}
                    </p>
                </Show>
            </form>
        </>
    );
};

export default CommentsCard;
