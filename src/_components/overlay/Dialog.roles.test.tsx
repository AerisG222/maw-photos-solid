import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, expect, test } from "vitest";

import ConfirmDialog from "./ConfirmDialog";
import Dialog from "./Dialog";

/*
   Each dialog announces itself as what it is, with the other one loaded.

   Kobalte builds both its dialog namespaces with `Object.assign` on one shared
   `DialogRoot`, so once the alert dialog's module has loaded, a plain dialog's
   content is the alert dialog's - see the comment in Dialog.tsx. Importing
   ConfirmDialog here is the point: it is what the app has loaded once anybody
   has been asked to confirm something. Before Dialog passed its own role, this
   passed only when no file importing ConfirmDialog happened to share the worker,
   which read as a flaky Dialog test.
*/
afterEach(() => {
    cleanup();
    document.body.innerHTML = "";
});

const rolesIn = (baseElement: HTMLElement) =>
    [...baseElement.querySelectorAll("[role]")]
        .map(el => el.getAttribute("role"))
        .filter(role => role === "dialog" || role === "alertdialog");

test("a dialog is a dialog, though the alert dialog is loaded", () => {
    const { baseElement } = render(() => (
        <Dialog open={true} title="Name Your Clan" onClose={() => undefined}>
            <p>body</p>
        </Dialog>
    ));

    expect(rolesIn(baseElement)).toEqual(["dialog"]);
});

test("a confirmation is still an alert dialog", () => {
    const { baseElement } = render(() => (
        <ConfirmDialog
            open={true}
            title="Delete this clan?"
            confirmLabel="Delete"
            onConfirm={() => undefined}
            onCancel={() => undefined}
        >
            <p>body</p>
        </ConfirmDialog>
    ));

    expect(rolesIn(baseElement)).toEqual(["alertdialog"]);
});
