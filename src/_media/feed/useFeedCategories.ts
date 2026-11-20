import { useContext } from "solid-js";
import { useGoTo } from "../services/_navigation";

import { suspending } from "../../_contexts/api/_queryHooks";
import { ClansContext } from "../../_contexts/api/ClansContext";
import { PeopleContext } from "../../_contexts/api/PeopleContext";
import { PlacesContext } from "../../_contexts/api/PlacesContext";
import { useFeedPreferences } from "./useFeedPreferences";
import { useFeedSubject } from "./_subject";
import { MediaTypeFilter } from "../../_models/MediaFilters";

/*
   The categories listing of a feed - the categories a person or clan turns up in,
   or the ones holding media taken at a place.

   Deliberately not the media hook with a flag: this route lists something else
   entirely, so it wants a different query, a different toolbar and none of the
   media machinery - no slideshow, no active item, no category lookup following
   whatever photo is on screen.
*/
export const useFeedCategories = () => {
    const goTo = useGoTo();
    const { rememberFilters } = useFeedPreferences();
    const { personCategoriesQuery } = useContext(PeopleContext);
    const { clanCategoriesQuery } = useContext(ClansContext);
    const { placeCategoriesQuery } = useContext(PlacesContext);

    const subject = useFeedSubject();

    // an id of undefined switches a query off, so only the one this feed is
    // about ever runs
    const personId = () => (subject.isClan() || subject.isPlace() ? undefined : subject.personId());
    const clanId = () => (subject.isClan() ? subject.clanId() : undefined);
    const placeId = () => (subject.isPlace() ? subject.placeId() : undefined);

    const personQuery = personCategoriesQuery(personId, subject.favoritesOnly, subject.mediaType);
    const clanQuery = clanCategoriesQuery(clanId, subject.favoritesOnly, subject.mediaType);
    const placeQuery = placeCategoriesQuery(placeId, subject.favoritesOnly, subject.mediaType);

    const query = () => {
        if (subject.isClan()) {
            return clanQuery;
        }

        return subject.isPlace() ? placeQuery : personQuery;
    };

    /*
       Read through `suspending`, so this is for a QueryBoundary: the first page
       is waited on there, and a failure with nothing to show is the boundary's.
       Only the query this feed is about is read - the other two are switched
       off, and reading one would wait for good.
    */
    const categories = () => suspending(query()).data.pages.flatMap(page => page?.results ?? []);

    // what the listing is an answer to: another subject or filter is another answer
    const answers = () => [
        subject.subject().kind,
        subject.subject().id,
        subject.favoritesOnly(),
        subject.mediaType()
    ];

    // the url still accounts for what is on screen
    const search = (favorites: boolean, type: MediaTypeFilter | undefined) => ({
        ...(favorites ? { f: true } : {}),
        ...(type ? { t: type } : {})
    });

    const apply = (next: ReturnType<typeof search>) => {
        rememberFilters(subject.subject(), next);
        goTo({ to: ".", search: next }, { replace: true });
    };

    const setFavoritesOnly = (on: boolean) => apply(search(on, subject.mediaType()));

    const setMediaType = (type: MediaTypeFilter | undefined) =>
        apply(search(subject.favoritesOnly(), type));

    const clearFilters = () => apply({});

    return {
        ...subject,
        categories,
        query,
        setFavoritesOnly,
        setMediaType,
        clearFilters,
        answers
    };
};
