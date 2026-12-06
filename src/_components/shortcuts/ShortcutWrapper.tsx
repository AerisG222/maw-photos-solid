import {
    ParentComponent,
    createRoot,
    createUniqueId,
    getOwner,
    onSettled,
    createEffect,
    runWithOwner,
    useContext
} from "solid-js";
import { createShortcut } from "@solid-primitives/keyboard";

import { ShortcutContext } from "../../_contexts/ShortcutContext";
import { isEditableTarget } from "./_util";

interface Props {
    name: string;
    disabled?: boolean;
    shortcutKeys?: string[];
    clickHandler: () => void;
}

const ShortcutWrapper: ParentComponent<Props> = props => {
    const [, { addShortcut, removeShortcut }] = useContext(ShortcutContext);
    let id: string | undefined = undefined;

    const clearShortcut = () => {
        if (id) {
            removeShortcut(id);
            id = undefined;
        }
    };

    const registerShortcut = (shortcut: string[], description: string) => {
        if (id) {
            return;
        }

        id = createUniqueId();

        addShortcut({ id, shortcut, description });
    };

    /*
       Bound in an effect keyed on the keys themselves, with each binding owned by
       its own root so that replacing them disposes the previous one.

       `createShortcut` registers against whatever owner is current and is cleaned
       up with it, so calling it from the component body - as this did - read the
       keys untracked and tied the binding's life to the component. A component
       rebuilt underneath its own key (a toolbar slot read twice, say) then left
       the old binding listening, and one press acted twice.

       The root is parented to the component explicitly: an effect's apply runs
       with no owner, and Solid 2 will not make a root there that nothing owns.
    */
    const owner = getOwner();

    createEffect(
        () => props.shortcutKeys,
        keys => {
            if (!keys) {
                return;
            }

            // the cleanup handed back, so replacing the keys disposes this binding
            return runWithOwner(owner, () =>
                createRoot(dispose => {
                    /*
                   `preventDefault: false`, and done here instead.

                   The primitive cancels the keystroke *before* it calls back,
                   so declining to act was not enough: a letter bound to a
                   toolbar button was swallowed by every text field in the
                   application, which is a shortcut eating the thing it was
                   supposed to stay out of the way of. Canceling it here
                   means only a press that actually does something does so.
                */
                    createShortcut(
                        keys,
                        event => {
                            // somebody typing into a field is not pressing a button
                            if (isEditableTarget(document.activeElement)) {
                                return;
                            }

                            // a control drawn as unavailable must not answer its key
                            if (props.disabled) {
                                return;
                            }

                            event?.preventDefault();
                            props.clickHandler();
                        },
                        { preventDefault: false }
                    );

                    return dispose;
                })
            );
        }
    );

    // what goes in the help dialog, read where it tracks; undefined while the control is unavailable
    createEffect(
        () =>
            props.shortcutKeys && !props.disabled
                ? { keys: props.shortcutKeys, name: props.name }
                : undefined,
        listing => {
            if (!listing) {
                clearShortcut();
            } else {
                registerShortcut(listing.keys, listing.name);
            }
        }
    );

    // a cleanup returned from onSettled may write; one from onCleanup may not (Solid 2.0.5)
    onSettled(() => clearShortcut);

    return <>{props.children}</>;
};

export default ShortcutWrapper;
