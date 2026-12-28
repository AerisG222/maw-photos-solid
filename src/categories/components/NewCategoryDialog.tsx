import { Component, Show, createSignal, useContext } from "solid-js";
import { linkOptions } from "@tanstack/solid-router";
import { format } from "date-fns";

import { AuthContext } from "../../_contexts/AuthContext";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { CategoryDraft, useCreateCategory } from "../../_contexts/api/sharing";
import { ManagedCategory } from "../../_models/Sharing";
import { useGoTo } from "../../_media/services/_navigation";
import { useOpenCategoryCards } from "../../category/hooks/useOpenCategoryCards";
import { categoryGridRoute } from "../../category/_routeTree";

import Checkbox from "../../_components/input/Checkbox";
import Dialog from "../../_components/overlay/Dialog";
import CategoryFields, { isComplete } from "../../category/components/CategoryFields";
import { explain } from "../../sharing/components/_explain";

// then on to the category, with what to share it with beside it
const NewCategoryDialog: Component<{ onClose: () => void }> = props => {
    const [auth] = useContext(AuthContext);
    const goTo = useGoTo();
    const create = useCreateCategory();
    const openCards = useOpenCategoryCards();

    const [draft, setDraft] = createSignal<CategoryDraft>({
        name: "",
        effectiveDate: format(new Date(), "yyyy-MM-dd")
    });
    const [inLibrary, setInLibrary] = createSignal(false);

    const canSave = () => isComplete(draft()) && !create.isPending;

    const open = (made: ManagedCategory | undefined) => {
        props.onClose();

        // made, but not to be found just now: the listing has it in a moment
        if (!made) {
            return;
        }

        openCards();
        goTo(
            linkOptions({
                to: categoryGridRoute.to,
                params: {
                    categoryYear: String(made.year),
                    categorySlug: made.slug,
                    mediaSlug: undefined
                }
            })
        );
    };

    const submit = () => {
        const { name, effectiveDate } = draft();

        afterSuccess(
            create.mutate({ name: name.trim(), effectiveDate, inLibrary: inLibrary() }),
            open
        );
    };

    return (
        <Dialog
            open
            title="New Category"
            error={create.error ? explain(create.error) : undefined}
            onClose={props.onClose}
            actions={
                <button
                    type="button"
                    class="btn btn-sm btn-primary"
                    disabled={!canSave()}
                    onClick={submit}
                >
                    Create
                </button>
            }
        >
            <CategoryFields value={draft()} onChange={setDraft} />

            <Show when={auth.accountStatus?.isAdmin}>
                <Checkbox
                    name="in-library"
                    title="Put it in the site's library, rather than making it yours"
                    isSelected={inLibrary()}
                    onChange={setInLibrary}
                />
            </Show>
        </Dialog>
    );
};

export default NewCategoryDialog;
