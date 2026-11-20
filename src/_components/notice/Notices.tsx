import { Component, For } from "solid-js";

import { dismissNotice, notices } from "./notices";

/*
   Where notices appear, mounted once for the app. The live region is always
   there, empty or not: a screen reader announces what is added to a region it
   already knows, and can miss one that arrives together with its content.
*/
const Notices: Component = () => (
    <div class="toast toast-bottom toast-center z-50" role="status" aria-live="polite">
        <For each={notices()}>
            {notice => (
                <div class="alert alert-error text-sm elev-overlay">
                    <span>{notice.text}</span>
                    <button
                        type="button"
                        class="btn btn-ghost btn-xs btn-square"
                        aria-label="Dismiss"
                        onClick={() => dismissNotice(notice.id)}
                    >
                        <span class="icon-[ic--round-close] size-4" aria-hidden="true" />
                    </button>
                </div>
            )}
        </For>
    </div>
);

export default Notices;
