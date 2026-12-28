import { Component, Show, useContext } from "solid-js";

import { AuthContext } from "../../_contexts/AuthContext";
import { CategoryMarksContext } from "../../_contexts/CategoryMarksContext";
import {
    canBulkEdit,
    canCreateCategories,
    canEditGps,
    canShareCategories
} from "../../_models/AccountStatus";
import type { CategoryFilters } from "../../categories/_search";

import Checkbox from "../input/Checkbox";
import MediaFilterOptions from "./MediaFilterOptions";

interface Props {
    filters: CategoryFilters;
    onChange: (changes: CategoryFilters) => void;
}

const CategoryFilterOptions: Component<Props> = props => {
    const [state] = useContext(AuthContext);
    const marks = useContext(CategoryMarksContext);

    /*
       For whoever may make categories, with or without any yet, and whoever still has
       something for them to find. On, each is always offered, so that it can be turned off.
    */
    const contributes = () => canCreateCategories(state.accountStatus) || marks.hasOwn();
    const offersOwn = () => contributes() || !!props.filters.mine;
    const offersDrafts = () => contributes() || marks.hasUnfinished() || !!props.filters.drafts;
    const offersPending = () => contributes() || marks.hasPending() || !!props.filters.pending;

    return (
        <>
            <MediaFilterOptions filters={props.filters} onChange={props.onChange} />

            <Show when={offersOwn() || offersDrafts() || offersPending()}>
                <h3 class="head3 mt-3">Contributions</h3>
            </Show>

            <Show when={offersOwn()}>
                <Checkbox
                    title="My categories"
                    name="mine"
                    isSelected={!!props.filters.mine}
                    onChange={mine => props.onChange({ mine: mine || undefined })}
                />
            </Show>

            <Show when={offersDrafts()}>
                <Checkbox
                    title="Drafts and empty"
                    name="drafts"
                    isSelected={!!props.filters.drafts}
                    onChange={drafts => props.onChange({ drafts: drafts || undefined })}
                />
            </Show>

            <Show when={offersPending()}>
                {/* to approve, and for whoever added them those waiting or declined */}
                <Checkbox
                    title="Pending photos"
                    name="pending"
                    isSelected={!!props.filters.pending}
                    onChange={pending => props.onChange({ pending: pending || undefined })}
                />
            </Show>

            <Show when={canBulkEdit(state.accountStatus)}>
                <h3 class="head3 mt-3">Admin</h3>
            </Show>

            {/* each finds what bulk edit then changes */}
            <Show when={canEditGps(state.accountStatus)}>
                <Checkbox
                    title="Missing GPS"
                    name="missing_gps"
                    isSelected={!!props.filters.noGps}
                    onChange={noGps => props.onChange({ noGps: noGps || undefined })}
                />
            </Show>

            <Show when={canShareCategories(state.accountStatus)}>
                {/* the categories holding a restricted photo - including any hidden from you */}
                <Checkbox
                    title="Restricted"
                    name="restricted"
                    isSelected={!!props.filters.restricted}
                    onChange={restricted => props.onChange({ restricted: restricted || undefined })}
                />
            </Show>
        </>
    );
};

export default CategoryFilterOptions;
