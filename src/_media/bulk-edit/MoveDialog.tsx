import { Component, For, Show, createMemo, createSignal, useContext } from "solid-js";

import { AuthContext } from "../../_contexts/AuthContext";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { useCategoriesForYear, useYears } from "../../_contexts/api/categories";
import { useManagedCategories, useMoveToCategory } from "../../_contexts/api/sharing";
import { Category } from "../../_models/Category";
import { isMine, plural } from "../../_models/Sharing";
import { Uuid } from "../../_models/Uuid";
import Dialog from "../../_components/overlay/Dialog";
import { explain } from "../../sharing/components/_explain";

interface Props {
    // where they are
    category: Pick<Category, "id" | "year" | "name">;
    mediaIds: Uuid[];
    // closing it is up to this
    onMoved: () => void;
    onClose: () => void;
}

/*
   Choosing where photos go instead: to one of the reader's own categories, as it takes deciding
   about both. An admin decides about every one, which is far too many for one list, so they
   choose the year first.
*/
const MoveDialog: Component<Props> = props => {
    const [auth] = useContext(AuthContext);
    const isAdmin = () => !!auth.accountStatus?.isAdmin;

    const move = useMoveToCategory();
    // those with no photos too, which the listings leave out
    const managed = useManagedCategories();

    const [pickedYear, setPickedYear] = createSignal<number>();
    const [pickedId, setPickedId] = createSignal("");

    const year = () => pickedYear() ?? props.category.year;
    const listedYears = useYears();
    const listed = useCategoriesForYear(() => (isAdmin() ? year() : 0));

    const years = createMemo(() =>
        [
            ...new Set([
                props.category.year,
                ...(listedYears.data ?? []),
                ...(managed.data ?? []).map(c => c.year)
            ])
        ].sort((a, b) => b - a)
    );

    const choices = createMemo(() => {
        const found = new Map<string, string>();

        for (const category of managed.data ?? []) {
            if (isAdmin()) {
                if (category.year === year()) {
                    found.set(category.id, category.name);
                }
            } else if (isMine(category, auth.accountStatus)) {
                found.set(category.id, `${category.name} (${category.year})`);
            }
        }

        if (isAdmin()) {
            for (const category of listed.data?.categories ?? []) {
                found.set(category.id, category.name);
            }
        }

        found.delete(props.category.id);

        return [...found]
            .map(([id, name]) => ({ id, name }))
            .sort((a, b) => a.name.localeCompare(b.name));
    });

    // none again once it is not among them
    const target = () => choices().find(c => c.id === pickedId());
    const isLoading = () => managed.isPending || (isAdmin() && listed.isPending);
    const problem = () => move.error ?? managed.error ?? listed.error;

    const apply = () => {
        const to = target();

        if (to) {
            afterSuccess(
                move.mutate({
                    id: props.category.id,
                    mediaIds: props.mediaIds,
                    categoryId: to.id as Uuid
                }),
                props.onMoved
            );
        }
    };

    return (
        <Dialog
            open
            title="Move to Another Category"
            error={problem() ? explain(problem()) : undefined}
            onClose={props.onClose}
            actions={
                <button
                    type="button"
                    class="btn btn-sm btn-primary"
                    disabled={!target() || move.isPending}
                    onClick={apply}
                >
                    Move {plural(props.mediaIds.length, "media item")}
                </button>
            }
        >
            <p class="my-2">
                Whoever sees the other category will see{" "}
                {props.mediaIds.length === 1 ? "it" : "them"}, and nobody will in{" "}
                {props.category.name} any more. Comments, favorites and people go along.
            </p>

            <Show
                when={isAdmin() || choices().length > 0 || isLoading()}
                fallback={<p class="text-sm text-muted">You have no other category.</p>}
            >
                <div class="flex flex-wrap gap-2">
                    <Show when={isAdmin()}>
                        <select
                            class="select select-sm w-auto"
                            aria-label="Year"
                            value={year()}
                            onChange={evt => setPickedYear(Number(evt.currentTarget.value))}
                        >
                            <For each={years()}>
                                {y => (
                                    <option value={y} selected={y === year()}>
                                        {y}
                                    </option>
                                )}
                            </For>
                        </select>
                    </Show>
                    <select
                        class="select select-sm min-w-60 flex-1"
                        aria-label="Category"
                        value={target()?.id ?? ""}
                        disabled={isLoading()}
                        onChange={evt => setPickedId(evt.currentTarget.value)}
                    >
                        <option value="">
                            {isLoading()
                                ? "Loading"
                                : choices().length > 0
                                  ? "Choose a category"
                                  : "No other category that year"}
                        </option>
                        <For each={choices()} keyed={c => c.id}>
                            {choice => (
                                <option value={choice().id} selected={choice().id === target()?.id}>
                                    {choice().name}
                                </option>
                            )}
                        </For>
                    </select>
                </div>
            </Show>
        </Dialog>
    );
};

export default MoveDialog;
