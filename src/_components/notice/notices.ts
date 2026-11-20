import { createRoot, createSignal } from "solid-js";

/*
   Short messages about something that happened away from where the user is
   looking - a save that failed after the screen had already shown it done.
   Shown in one place for the whole app (see Notices), and gone by themselves.

   In a root of its own, as it belongs to no one component.
*/
export interface Notice {
    id: number;
    text: string;
}

const SHOWN_FOR_MS = 6000;

const [notices, setNotices] = createRoot(() => createSignal<Notice[]>([]));
let lastId = 0;

export { notices };

export const dismissNotice = (id: number) => {
    setNotices(list => list.filter(notice => notice.id !== id));
};

/*
   The same message twice is said once: three failed saves in a row are one
   problem. Checked inside the setter, against the list as it stands - a read
   of `notices()` still answers with the old list until the frame ends, so two
   failures landing together both found it empty.
*/
export const showNotice = (text: string) => {
    const id = ++lastId;

    setNotices(list =>
        list.some(notice => notice.text === text) ? list : [...list, { id, text }]
    );
    // a no-op for a message that was already showing
    window.setTimeout(() => dismissNotice(id), SHOWN_FOR_MS);
};
