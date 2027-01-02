import { Component, For, Show, createSignal, useContext } from "solid-js";

import { AuthContext } from "../../_contexts/AuthContext";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { useCategoryOwners, useSetCategoryOwner } from "../../_contexts/api/sharing";
import { ManagedCategory, describeNewOwner, isMine, nameOf } from "../../_models/Sharing";
import { Uuid } from "../../_models/Uuid";

import Section from "../../_components/layout/Section";
import ConfirmDialog from "../../_components/overlay/ConfirmDialog";
import { explain } from "../../sharing/components/_explain";

const LIBRARY = "library";

// whose a category is, for an admin to change. Only
// whoever could have made one can be given it, as having one lets them invite people
const CategoryOwner: Component<{ category: ManagedCategory }> = props => {
    const [auth] = useContext(AuthContext);
    const owners = useCategoryOwners();
    const setOwner = useSetCategoryOwner();

    // once one is picked; until then, whoever has it
    const [picked, setPicked] = createSignal<string>();
    const [isAsking, setIsAsking] = createSignal(false);

    const current = () => props.category.ownerId ?? LIBRARY;
    const value = () => picked() ?? current();

    const choices = () => [
        { id: LIBRARY, name: "The site's library" },
        ...(auth.accountStatus?.id ? [{ id: auth.accountStatus.id, name: "You" }] : []),
        ...(owners.data ?? [])
            .filter(p => p.id !== auth.accountStatus?.id)
            .map(p => ({ id: p.id, name: nameOf(p) })),
        // whoever has it may have been disabled since, or no longer be let create one
        ...(props.category.ownerId &&
        !isMine(props.category, auth.accountStatus) &&
        !owners.data?.some(p => p.id === props.category.ownerId)
            ? [
                  {
                      id: props.category.ownerId as string,
                      name: props.category.ownerName ?? "somebody"
                  }
              ]
            : [])
    ];

    const newOwner = () => {
        switch (value()) {
            case LIBRARY:
                return undefined;
            case auth.accountStatus?.id:
                return "You";
            default:
                return choices().find(c => c.id === value())?.name ?? "Somebody";
        }
    };

    const close = () => {
        setOwner.reset();
        setIsAsking(false);
    };

    const apply = () =>
        afterSuccess(
            setOwner.mutate({
                id: props.category.id,
                ownerId: value() === LIBRARY ? null : (value() as Uuid)
            }),
            () => {
                setPicked(undefined);
                close();
            }
        );

    return (
        <Section title="Owner">
            <p class="my-2 text-sm text-muted">
                Whoever owns it decides who sees it and which media goes in it. The library's is
                looked after by the admins, and whoever they let.
            </p>
            <p class="my-2 text-sm text-muted">
                Only people who can create categories are listed. To add somebody, give them a role
                that allows it first.
            </p>
            <div class="flex flex-wrap gap-2">
                <select
                    class="select select-sm w-auto min-w-60"
                    aria-label="Owner"
                    value={value()}
                    onChange={evt => setPicked(evt.currentTarget.value)}
                >
                    <For each={choices()} keyed={c => c.id}>
                        {choice => (
                            <option value={choice().id} selected={choice().id === value()}>
                                {choice().name}
                            </option>
                        )}
                    </For>
                </select>
                <button
                    type="button"
                    class="btn btn-sm btn-outline"
                    disabled={value() === current()}
                    onClick={() => setIsAsking(true)}
                >
                    Change owner
                </button>
            </div>

            <Show when={isAsking()}>
                <ConfirmDialog
                    open
                    title="Change the owner?"
                    confirmLabel="Change owner"
                    pending={setOwner.isPending}
                    error={setOwner.error ? explain(setOwner.error) : undefined}
                    onConfirm={apply}
                    onCancel={close}
                >
                    <For each={describeNewOwner(newOwner(), props.category, auth.accountStatus)}>
                        {line => <p class="mb-2">{line}</p>}
                    </For>
                </ConfirmDialog>
            </Show>
        </Section>
    );
};

export default CategoryOwner;
