import { Component, Show, createSignal, useContext } from "solid-js";

import { AuthContext } from "../../_contexts/AuthContext";
import { canCreateCategories } from "../../_models/AccountStatus";

import Icon from "../../_components/icon/Icon";
import NewCategoryDialog from "./NewCategoryDialog";

// the only place to make one, for whoever may
const NewCategoryButton: Component = () => {
    const [auth] = useContext(AuthContext);
    const [isAdding, setIsAdding] = createSignal(false);

    return (
        <Show when={canCreateCategories(auth.accountStatus)}>
            <button
                type="button"
                class="btn btn-sm btn-outline btn-secondary shrink-0"
                aria-label="New category"
                title="New category"
                onClick={() => setIsAdding(true)}
            >
                <Icon classes="icon-[ic--round-add] text-lg" />
                New
            </button>

            <Show when={isAdding()}>
                <NewCategoryDialog onClose={() => setIsAdding(false)} />
            </Show>
        </Show>
    );
};

export default NewCategoryButton;
