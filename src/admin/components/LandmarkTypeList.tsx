import { Component, For, Show, createMemo, createSignal } from "solid-js";

import { suspending } from "../../_contexts/api/_queryHooks";
import { useLandmarkTypes, useSetLandmarkTypeHidden } from "../../_contexts/api/landmarks";
import { LandmarkType } from "../../_models/Landmark";

import Loading from "../../_components/loading/Loading";
import QueryBoundary from "../../_components/state/QueryBoundary";
import SearchField from "../../_components/input/SearchField";

type Choice = "default" | "hide" | "show";

const choiceOf = (type: LandmarkType): Choice =>
    type.hiddenOverride === null ? "default" : type.hiddenOverride ? "hide" : "show";

const hiddenFor = (choice: Choice) => (choice === "default" ? null : choice === "hide");

const nameOf = (type: LandmarkType) => type.label ?? type.id;

// which types to list, by what is decided for them now - override and rule together
type Visibility = "all" | "shown" | "hidden";

const visibilities: { value: Visibility; label: string }[] = [
    { value: "all", label: "All" },
    { value: "shown", label: "Shown" },
    { value: "hidden", label: "Hidden" }
];

const isVisible = (visibility: Visibility, type: LandmarkType) =>
    visibility === "all" || type.hidden === (visibility === "hidden");

/*
   Which kinds of landmark the Where card names - an admin's review of the
   noise, a type at a time.

   Every type a landmark carries, most common first, since those are the ones
   worth deciding. Each follows the built-in deny list unless told otherwise,
   and a landmark is hidden only when every type it has is hidden: hiding "pub"
   takes away a pub, not a pub that is also a listed building.

   Types that mean the landmark is gone (a destroyed building, a former
   theater) are decided by the API from Wikidata and only marked here.
*/
const LandmarkTypeList: Component = () => {
    const types = suspending(useLandmarkTypes());
    const setHidden = useSetLandmarkTypeHidden();

    const [filter, setFilter] = createSignal("");
    const [visibility, setVisibility] = createSignal<Visibility>("all");

    const matchesTerm = createMemo(
        () => {
            const term = filter().trim().toLowerCase();
            const all = types.data ?? [];

            return term
                ? all.filter(
                      t => nameOf(t).toLowerCase().includes(term) || t.id.toLowerCase() === term
                  )
                : all;
        },
        { lazy: true }
    );

    const shown = createMemo(() => matchesTerm().filter(t => isVisible(visibility(), t)), {
        lazy: true
    });

    // counts for what the search finds, so each choice says what it would list
    const countOf = (v: Visibility) => matchesTerm().filter(t => isVisible(v, t)).length;

    const pendingId = () => (setHidden.isPending ? setHidden.variables?.id : undefined);

    return (
        <div class="mx-auto flex max-w-3xl flex-col gap-3 px-4">
            <p class="text-sm text-muted">
                The landmarks on the Where card of a photo or video are the Wikipedia articles about
                places near where it was taken, and their types come from Wikidata, Wikipedia's
                sister project. A landmark is hidden only when every type it has is hidden. Each
                type follows the built-in list unless you choose otherwise.
            </p>

            <SearchField
                value={filter()}
                placeholder="Find a type"
                onInput={setFilter}
                onClear={() => setFilter("")}
                canClear={filter() !== ""}
            />

            <Show when={setHidden.isError}>
                <p role="alert" class="text-sm text-error">
                    Could not save that change - the list shows what is saved.
                </p>
            </Show>

            <QueryBoundary errorTitle="Could not load the landmark types" skeleton={<Loading />}>
                <div class="join" role="radiogroup" aria-label="Show types that are">
                    <For each={visibilities}>
                        {v => (
                            <input
                                type="radio"
                                name="landmark-type-visibility"
                                class="btn join-item btn-sm"
                                aria-label={`${v.label} (${countOf(v.value)})`}
                                checked={visibility() === v.value}
                                onChange={() => setVisibility(v.value)}
                            />
                        )}
                    </For>
                </div>
                <Show
                    when={shown().length > 0}
                    fallback={<p class="text-sm text-muted">No landmark types to list.</p>}
                >
                    <ul class="flex flex-col" aria-label="Landmark types">
                        <For each={shown()}>
                            {type => (
                                <li
                                    class={[
                                        "flex items-center gap-3 border-b border-base-300 py-1",
                                        { "text-muted": type.hidden || type.gone }
                                    ]}
                                >
                                    <span class="min-w-0 grow">
                                        <a
                                            href={`https://www.wikidata.org/wiki/${type.id}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            class="hover:underline"
                                        >
                                            {nameOf(type)}
                                        </a>
                                        <Show when={type.gone}>
                                            <span
                                                class="badge badge-sm ml-2"
                                                title="Means the landmark no longer stands - hidden when Wikidata gives no end date"
                                            >
                                                gone
                                            </span>
                                        </Show>
                                    </span>

                                    <span class="shrink-0 text-xs text-muted">
                                        {type.landmarkCount}
                                    </span>

                                    <select
                                        class="select select-sm w-44 shrink-0"
                                        aria-label={`Show or hide ${nameOf(type)}`}
                                        value={choiceOf(type)}
                                        disabled={pendingId() === type.id}
                                        onChange={evt =>
                                            setHidden.mutate({
                                                id: type.id,
                                                hidden: hiddenFor(evt.currentTarget.value as Choice)
                                            })
                                        }
                                    >
                                        <option
                                            value="default"
                                            selected={choiceOf(type) === "default"}
                                        >
                                            {type.hiddenByRule
                                                ? "Built-in: hidden"
                                                : "Built-in: shown"}
                                        </option>
                                        <option value="hide" selected={choiceOf(type) === "hide"}>
                                            Always hide
                                        </option>
                                        <option value="show" selected={choiceOf(type) === "show"}>
                                            Always show
                                        </option>
                                    </select>
                                </li>
                            )}
                        </For>
                    </ul>
                </Show>
            </QueryBoundary>
        </div>
    );
};

export default LandmarkTypeList;
