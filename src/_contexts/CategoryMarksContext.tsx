import { ParentComponent, createContext, createMemo, useContext } from "solid-js";

import { Uuid } from "../_models/Uuid";
import {
    CategoryMark,
    ManagedCategory,
    isMine,
    isUnfinished,
    markCategory
} from "../_models/Sharing";
import { countPending } from "../_models/Submission";
import { useManagedCategories, useSubmissions } from "./api/sharing";
import { AuthContext } from "./AuthContext";

/*
   What the reader should know about a category wherever categories are listed: that it is
   theirs, or a draft, or has photos waiting. And those with no photos yet, which the ordinary
   listings leave out.

   Asked once for the whole app, and apart from the listings: they come from half a dozen
   places, and a tile looks itself up here rather than each of those having to say. Nothing
   waits for it - a mark that is late, or that failed, is only a mark.
*/
export interface CategoryMarks {
    marksOf: (id: Uuid) => CategoryMark[];
    // with nothing in them, newest first: the reader's own, and for an admin everybody's
    empty: () => ManagedCategory[];
    hasOwn: () => boolean;
    hasUnfinished: () => boolean;
    // photos the reader decides about, or added to somebody else's
    hasPending: () => boolean;
    toApprove: () => number;
}

export const CategoryMarksContext = createContext<CategoryMarks>({
    marksOf: () => [],
    empty: () => [],
    hasOwn: () => false,
    hasUnfinished: () => false,
    hasPending: () => false,
    toApprove: () => 0
});

export const CategoryMarksProvider: ParentComponent = props => {
    const [auth] = useContext(AuthContext);
    const isIn = () => auth.isLoggedIn && auth.accountStatus?.status === "active";
    const managed = useManagedCategories(isIn);
    const submissions = useSubmissions(isIn);

    const categories = createMemo(() => managed.data ?? []);
    const byId = createMemo(() => new Map(categories().map(c => [c.id, c] as const)));
    const pending = createMemo(() => countPending(submissions.data ?? [], auth.accountStatus));

    const empty = createMemo(() => categories().filter(c => c.mediaCount === 0));

    const value: CategoryMarks = {
        marksOf: id => markCategory(byId().get(id), pending().get(id), auth.accountStatus),
        empty,
        hasOwn: () => categories().some(c => isMine(c, auth.accountStatus)),
        hasUnfinished: () => categories().some(isUnfinished),
        hasPending: () => pending().size > 0,
        toApprove: () => [...pending().values()].reduce((sum, p) => sum + p.toApprove, 0)
    };

    return <CategoryMarksContext value={value}>{props.children}</CategoryMarksContext>;
};
