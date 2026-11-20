import { Component, For, Show, createSignal, useContext } from "solid-js";

import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { MediaContext } from "../../_contexts/api/MediaContext";
import { Category } from "../../_models/Category";
import { Media } from "../../_models/Media";

interface Props {
    activeCategory: Category | undefined;
    activeMedia: Media | undefined;
}

const CommentsCard: Component<Props> = props => {
    const { commentsQuery, addCommentMutation } = useContext(MediaContext);
    /*
       What is typed, for this photo: empty again on stepping to another one,
       so a half-written comment is never posted beneath the wrong photo.
    */
    const [commentText, setCommentText] = createSignal(() => {
        void props.activeMedia?.id;

        return "";
    });

    // eslint-disable-next-line solid/reactivity -- an accessor handed to a query factory, which reads it inside its own tracked options
    const comments = commentsQuery(() => props.activeMedia!.id);

    const clearComment = (evt: Event) => {
        evt.preventDefault();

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
            <Show when={comments.isSuccess}>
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
            </Show>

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
            </form>
        </>
    );
};

export default CommentsCard;
