import { Component, Show, useContext } from "solid-js";

import { AuthContext } from "../../_contexts/AuthContext";
import { canBulkEdit, canEditGps, canShareCategories } from "../../_models/AccountStatus";
import type { CategoryFilters } from "../../categories/_search";

import Checkbox from "../input/Checkbox";
import MediaFilterOptions from "./MediaFilterOptions";

interface Props {
    filters: CategoryFilters;
    onChange: (changes: CategoryFilters) => void;
}

const CategoryFilterOptions: Component<Props> = props => {
    const [state] = useContext(AuthContext);

    return (
        <>
            <MediaFilterOptions filters={props.filters} onChange={props.onChange} />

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
