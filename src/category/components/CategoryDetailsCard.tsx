import { Component, Show, createSignal, useContext } from "solid-js";

import { AuthContext } from "../../_contexts/AuthContext";
import { MediaSettingsContext } from "../../_contexts/settings/MediaSettingsContext";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { CategoryDraft, useManagedCategory, useUpdateCategory } from "../../_contexts/api/sharing";
import { suspending } from "../../_contexts/api/_queryHooks";
import { useGoTo } from "../../_media/services/_navigation";
import { ManagedCategory, isMine } from "../../_models/Sharing";
import { Uuid } from "../../_models/Uuid";
import { categoryViewLink } from "../_routeTree";

import Section from "../../_components/layout/Section";
import QueryBoundary from "../../_components/state/QueryBoundary";
import Problem from "../../sharing/components/Problem";
import CategoryFields, { isComplete } from "./CategoryFields";
import CategoryOwner from "./CategoryOwner";
import CategoryTeaser from "./CategoryTeaser";

// a category in the sidebar, for whoever may change it: its name, its teaser, and whose it is
const CategoryDetailsCard: Component<{ categoryId: Uuid }> = props => {
    const [auth] = useContext(AuthContext);
    const category = suspending(useManagedCategory(() => props.categoryId));

    const owner = () => {
        const { ownerId, ownerName } = category.data;

        if (isMine(category.data, auth.accountStatus)) {
            return "Yours";
        }

        return ownerId ? `${ownerName ?? "Somebody"}'s` : "In the site's library";
    };

    return (
        <div class="flex flex-col gap-2">
            <p class="text-sm text-muted">
                {owner()}.{" "}
                {category.data.isDraft
                    ? "A draft: nobody it could be shared with can see it yet."
                    : "Shared."}
            </p>
            {/* the library's that only admins see is meant to be so, and is copied */}
            <Show when={category.data.isDraft && category.data.ownerId}>
                <p class="text-sm text-muted">
                    Until it is shared, the site has only one copy of what is uploaded here. Keep
                    your own.
                </p>
            </Show>

            <NameAndDate category={category.data} />
            {/* its own, so that the rest can be changed whatever becomes of it */}
            <QueryBoundary errorTitle="Could not load its teaser">
                <CategoryTeaser categoryId={props.categoryId} />
            </QueryBoundary>

            <Show when={auth.accountStatus?.isAdmin}>
                <CategoryOwner category={category.data} />
            </Show>
        </div>
    );
};

const NameAndDate: Component<{ category: ManagedCategory }> = props => {
    const [settings] = useContext(MediaSettingsContext);
    const goTo = useGoTo();
    const update = useUpdateCategory();

    // once something is typed; until then, what is stored
    const [draft, setDraft] = createSignal<CategoryDraft>();
    const value = (): CategoryDraft =>
        draft() ?? { name: props.category.name, effectiveDate: props.category.effectiveDate };

    const isDirty = () =>
        value().name.trim() !== props.category.name ||
        value().effectiveDate !== props.category.effectiveDate;
    // people have links to it by its year, and those stop working
    const movesYear = () =>
        !props.category.isDraft &&
        isComplete(value()) &&
        Number(value().effectiveDate.slice(0, 4)) !== props.category.year;

    const save = () => {
        const { name, effectiveDate } = value();
        const { id, year, slug } = props.category;
        const { view } = settings;

        // kept as typed until it is what is stored too, or the old name would flash back
        afterSuccess(update.mutate({ id, name: name.trim(), effectiveDate }), saved => {
            // a draft's address follows its name, and any one's follows its year
            if (saved && (saved.year !== year || saved.slug !== slug)) {
                goTo(categoryViewLink(view, String(saved.year), saved.slug), { replace: true });
            }
        });
    };

    return (
        <Section title="Name and date">
            <CategoryFields value={value()} onChange={setDraft} />
            <Show when={movesYear()}>
                <p class="mb-2 text-sm text-warning">
                    Its address has the year in it, so links people have to it will stop working.
                </p>
            </Show>
            <button
                type="button"
                class="btn btn-sm btn-primary btn-outline"
                disabled={!isDirty() || !isComplete(value()) || update.isPending}
                onClick={save}
            >
                Save
            </button>
            <Problem error={update.error} />
        </Section>
    );
};

export default CategoryDetailsCard;
