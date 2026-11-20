import { Accessor, untrack } from "solid-js";
import { LinkOptions, useNavigate, useParams, useRouter } from "@tanstack/solid-router";

import { Media } from "../../_models/Media";

// the parts of a media address every media route shares, each optional
export interface MediaParams {
    categoryYear?: string;
    categorySlug?: string;
    mediaSlug?: string;
}

/*
   Every param of the current match, typed across all the routes - a media
   service is shared by a category, a feed and the random stack, and asks the
   same three questions of each.
*/
export const useMediaParams = (): Accessor<MediaParams> => useParams({ strict: false });

/*
   Set on the history entry a photo is opened into from a listing, and carried
   along as it steps to its neighbors - each step replaces the entry rather than
   adding one. Closing the photo can then go back to the listing it came from
   instead of piling another entry on top, so Back leaves the listing rather
   than unwinding every photo that was looked at.
*/
declare module "@tanstack/history" {
    interface HistoryState {
        openedFromListing?: boolean;
    }
}

export type GoTo = (
    link: LinkOptions,
    // `state: true` keeps the current entry's state - see HistoryState above
    options?: { replace?: boolean; state?: true }
) => void;

/*
   A move the address has to make by itself - off a photo that is not in the
   list, or onto the first one - worked out apart from making it. The screens
   ask for it in an effect's tracked half, so everything it was worked out
   from is followed, and make it in the other half, where a navigation can be
   written. See `BaseMediaService.redirect`.
*/
export interface Redirect {
    link: LinkOptions;
    options: { replace: true; state?: true };
}

/*
   Navigate by typed link, where going where you already are does nothing.

   TanStack Router reloads the whole match instead, handing every reader a new
   location - and the media screens keep the address where it belongs with
   effects that navigate when it is wrong, so each would run again on its own
   navigation and never stop. That froze the browser hard enough that its
   devtools would not open. The target is built the way the router builds it,
   so a trailing slash or a reordered query string is still the same place.
*/
export const useGoTo = (): GoTo => {
    const router = useRouter();
    const navigate = useNavigate();

    /*
       A link given as an `href` is taken apart first, as navigating with it
       does: building a location from an `href` ignores it, and the target came
       out as wherever the router already was minus its query string - never
       the same place, so the effects above navigated on every run.
    */
    const asBuildable = (link: LinkOptions) => {
        if (link.href === undefined || link.to !== undefined) {
            return link;
        }

        const url = new URL(link.href, window.location.origin);

        return {
            to: url.pathname,
            search: router.options.parseSearch(url.search),
            hash: url.hash.slice(1) || undefined
        };
    };

    /*
       Untracked: building the target and comparing it reads the router's
       state, which is a question about this moment. Called from an effect's
       apply - the services navigate from effects - those reads were reported
       as ones that would not update, which is the point.
    */
    return (link, options) =>
        untrack(() => {
            const target = router.buildLocation(
                asBuildable(link) as Parameters<typeof router.buildLocation>[0]
            );
            const trim = (href: string) => href.replace(/\/+(?=$|\?|#)/, "");

            if (trim(target.href) === trim(router.latestLocation.href)) {
                return;
            }

            void navigate({
                ...link,
                replace: options?.replace,
                ...(options?.state ? { state: options.state } : {})
            } as Parameters<typeof navigate>[0]);
        });
};

/*
   The params a photo is addressed by where media spans categories - a feed, or
   the random stack - or none at all, for the listing itself.

   Always all three, undefined when there is no photo, and never left out. A
   link that leaves out one of its route's params does not mean "without it":
   TanStack Router fills it in from the current address. So the link back to a
   feed's grid, built with no params from a photo in that feed, led straight back
   to the same photo, and it could not be closed.
*/
export const photoParams = (media: Media | undefined) => ({
    categoryYear: media ? String(media.categoryYear) : undefined,
    categorySlug: media?.categorySlug,
    mediaSlug: media?.slug
});
