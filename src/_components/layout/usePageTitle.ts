import { Accessor, createEffect } from "solid-js";

export const SITE_TITLE = "MaW Photos";

/*
   Names the browser tab, and so the page's entry in the history and what a
   screen reader says on arriving. `Layout` calls this for every page it wraps;
   only a page without one - signing in, and out - calls it for itself.

   No name yet, as while a category is on its way, is the site's own.

   Cleared on the way out only if it is still this page's: the next page may
   have been named already.
*/
export const usePageTitle = (name: Accessor<string | undefined>) => {
    createEffect(
        () => name(),
        current => {
            const title = current ? `${current} · ${SITE_TITLE}` : SITE_TITLE;

            document.title = title;

            return () => {
                if (document.title === title) {
                    document.title = SITE_TITLE;
                }
            };
        }
    );
};
