import { Component, For, createUniqueId, onSettled, useContext } from "solid-js";

import { ShortcutInfo, ShortcutContext } from "../../_contexts/ShortcutContext";
import { createShortcut } from "@solid-primitives/keyboard";

import { isEditableTarget } from "./_util";

import Dialog from "../overlay/Dialog";
import ShortcutKey from "./ShortcutKey";

const ShortcutDialog: Component = () => {
    const [shortcutContext, { addShortcut, removeShortcut, setShowDialog }] =
        useContext(ShortcutContext);
    const id = createUniqueId();

    // listed once the dialog is in place: a write, so not from the component body
    onSettled(() => {
        addShortcut({
            id: id,
            shortcut: ["?"],
            description: "Show this help dialog"
        });

        // and taken off again from the cleanup returned here, which may write
        return () => removeShortcut(id);
    });

    // bound in the body, so it is the component's to dispose; see ShortcutWrapper on preventDefault
    createShortcut(
        ["Shift", "?"],
        event => {
            if (isEditableTarget(document.activeElement)) {
                return;
            }

            event?.preventDefault();
            setShowDialog(true);
        },
        { preventDefault: false }
    );

    const sortShortcuts = (a: ShortcutInfo, b: ShortcutInfo) => {
        return (a.shortcut[0] ?? "").localeCompare(b.shortcut[0] ?? "");
    };

    const getShortcuts = () => {
        return [...shortcutContext.shortcuts].sort(sortShortcuts);
    };

    return (
        <Dialog
            open={shortcutContext.showDialog}
            title="Active Shortcuts"
            cancelLabel="Close"
            onClose={() => setShowDialog(false)}
        >
            <div class="max-h-[400px] overflow-y-auto">
                <For each={getShortcuts()}>{shortcut => <ShortcutKey shortcut={shortcut} />}</For>
            </div>
        </Dialog>
    );
};

export default ShortcutDialog;
