import { DEV } from "solid-js";

/*
   How many of each component are alive, for the dev console:
   `__census()` in the browser, `__census("FavoriteIcon")` for one name.

   Written after a tile was found making six of each badge and showing one -
   the copies were never on the page and never disposed, and nothing reported
   them. Compare a component's count with what is on screen: a count that is a
   multiple of the visible one is the same mistake again.

   Disposed owners are unlinked from their parents, so walking down from the
   roots finds only the living. The roots are collected as owners are made,
   which is why this is installed before anything renders. Dev only: `DEV` is
   undefined in a production build, and this does nothing there.
*/
interface OwnerNode {
    _name?: string;
    _parent: OwnerNode | null;
    _firstChild: OwnerNode | null;
    _nextSibling: OwnerNode | null;
}

const roots = new Set<OwnerNode>();

const count = () => {
    const counts = new Map<string, number>();
    const stack = [...roots];

    while (stack.length > 0) {
        const owner = stack.pop()!;
        const name = owner._name;

        // component roots are labelled `<Name>`; the rest are computations
        if (name?.startsWith("<")) {
            counts.set(name, (counts.get(name) ?? 0) + 1);
        }

        for (let child = owner._firstChild; child; child = child._nextSibling) {
            stack.push(child);
        }
    }

    return counts;
};

export const installCensus = () => {
    if (!DEV) {
        return;
    }

    const previous = DEV.hooks.onOwner;

    DEV.hooks.onOwner = created => {
        previous?.(created);

        let owner = created as unknown as OwnerNode;

        while (owner._parent) {
            owner = owner._parent;
        }

        roots.add(owner);
    };

    (window as unknown as { __census: (name?: string) => unknown }).__census = name => {
        const counts = count();

        if (name) {
            return counts.get(`<${name}>`) ?? 0;
        }

        return Object.fromEntries([...counts].sort((a, b) => b[1] - a[1]));
    };
};
