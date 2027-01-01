import { flush } from "solid-js";
import { cleanup, render, screen, within, fireEvent } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";

import { MediaBreakpointProvider } from "../../_contexts/MediaBreakpointContext";
import BulkEditSidebar from "./BulkEditSidebar";
import { BulkEditFilter } from "./BulkEditFilterCard";
import { atWidth } from "../../_testing/breakpoints";
import { ApiProvider } from "../../_testing/api";
import { groupId, siteGroup } from "../../_testing/groups";
import { Uuid } from "../../_models/Uuid";

/*
   Bulk edit's tools were a second copy of what the Inspector had been before it
   learned to be three shapes: a hard `w-[500px]` handed to the layout's sidebar
   slot. In flow, on a 390px viewport, that stretched the layout's bottom row to
   the height of the cards and squeezed the chrome beside it to nothing -
   measured in a browser at `h=600` with the toolbar at zero width, and the
   document scrolling sideways to 500px.

   The answer was not to make it a sheet. Picking photographs and typing one set
   of coordinates for all of them needs the selection and the form in view at
   once, so the view is simply not offered where the panel cannot dock. That
   leaves this with one shape, which is what is pinned here.
*/

interface SidebarOptions {
    canEditGps?: boolean;
    canShare?: boolean;
    canRestrict?: boolean;
    canRemove?: boolean;
    onRemove?: () => void;
    onMove?: () => void;
    selectedCount?: number;
    selectedNotShownCount?: number;
    onClearOverride?: () => void;
    onRestrict?: (groups: Uuid[]) => void;
    onClearRestriction?: () => void;
    restrictionMessages?: string[];
    hiddenCount?: number;
    filter?: BulkEditFilter;
    categoryGroups?: Uuid[];
    onSaveCategoryGroups?: (groups: Uuid[]) => void;
    categoryGroupsMessages?: string[];
}

const sidebar = ({
    canEditGps = true,
    canShare = true,
    canRestrict = canShare,
    canRemove = false,
    onRemove = () => undefined,
    onMove = () => undefined,
    selectedCount = 0,
    selectedNotShownCount = 0,
    onClearOverride = () => undefined,
    onRestrict = () => undefined,
    onClearRestriction = () => undefined,
    restrictionMessages = [],
    hiddenCount = 0,
    filter = "all",
    categoryGroups = ["admin", "friend"].map(groupId),
    onSaveCategoryGroups = () => undefined,
    categoryGroupsMessages = []
}: SidebarOptions = {}) => {
    atWidth(1280);

    // the access cards' boundaries ask the query client to retry what failed
    return render(() => (
        <ApiProvider>
            <MediaBreakpointProvider>
                <BulkEditSidebar
                    canEditGps={canEditGps}
                    canShare={canShare}
                    canRestrict={canRestrict}
                    canRemove={canRemove}
                    onRemove={onRemove}
                    onMove={onMove}
                    isRemovePending={false}
                    onSave={() => undefined}
                    onClearOverride={onClearOverride}
                    selectedCount={selectedCount}
                    selectedNotShownCount={selectedNotShownCount}
                    filter={filter}
                    onFilterChange={() => undefined}
                    isGrouped={false}
                    onGroupedChange={() => undefined}
                    hiddenCount={hiddenCount}
                    onSelectAll={() => undefined}
                    onDeselectAll={() => undefined}
                    onPreviousMissingGps={() => undefined}
                    onNextMissingGps={() => undefined}
                    hasPreviousMissingGps={false}
                    hasNextMissingGps={false}
                    groups={["admin", "demo", "friend"].map(siteGroup)}
                    adminGroupId={groupId("admin")}
                    onRestrict={onRestrict}
                    onClearRestriction={onClearRestriction}
                    isRestrictionPending={false}
                    restrictionMessages={restrictionMessages}
                    categoryGroups={categoryGroups}
                    onSaveCategoryGroups={onSaveCategoryGroups}
                    isCategoryGroupsPending={false}
                    categoryGroupsMessages={categoryGroupsMessages}
                />
            </MediaBreakpointProvider>
        </ApiProvider>
    ));
};

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

/*
   One card's controls. The two access cards offer the same group checkboxes,
   and the gps card has a Save of its own, so a control is only unambiguous
   within its card.
*/
const card = (title: string) => {
    const element = screen.getByText(title).closest<HTMLElement>(".bg-base-300");

    if (!element) {
        throw new Error(`No card titled ${title}`);
    }

    return within(element);
};

const photoAccess = () => card("Media Access");
const categoryAccess = () => card("Category Access");

describe("the bulk edit tools", () => {
    // beside the photographs, part of the page - never over them
    test("sit alongside, as part of the page", () => {
        sidebar();

        flush();
        expect(screen.getByRole("complementary", { name: "Bulk Edit Tools" })).toBeInTheDocument();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    // nothing is covered, so there is nothing to dismiss
    test("offer no way to dismiss them", () => {
        sidebar();

        flush();
        expect(screen.queryByLabelText("Close Bulk Edit Tools")).not.toBeInTheDocument();
    });

    test("and still carry the tools", () => {
        sidebar();

        flush();
        expect(screen.getByText("Select All")).toBeInTheDocument();
        expect(screen.getByText("GPS")).toBeInTheDocument();
    });

    test("a gps editor has those tools, and nothing about who sees what", () => {
        sidebar({ canShare: false });

        flush();
        expect(screen.getByText("GPS")).toBeInTheDocument();
        expect(screen.queryByText("Media Access")).not.toBeInTheDocument();
        expect(screen.queryByText("Category Access")).not.toBeInTheDocument();
        expect(screen.queryByLabelText("Restricted Media")).not.toBeInTheDocument();
    });

    test("and whoever shares the library has the opposite", () => {
        sidebar({ canEditGps: false });

        flush();
        expect(screen.queryByText("GPS")).not.toBeInTheDocument();
        expect(screen.getByText("Media Access")).toBeInTheDocument();
        expect(screen.getByText("Category Access")).toBeInTheDocument();
    });

    test("offer every filter as one choice", () => {
        sidebar();

        flush();
        expect(screen.getByLabelText("All Media")).toBeChecked();
        expect(screen.getByLabelText("Media without GPS Data")).not.toBeChecked();
        expect(screen.getByLabelText("Media with a GPS Override")).not.toBeChecked();
        expect(screen.getByLabelText("Restricted Media")).not.toBeChecked();
    });

    /*
       A photo restricted to groups the admin does not hold is missing from the
       grid they normally see, so without this nothing would say it exists.
    */
    test("point out restricted photos hidden from you", () => {
        sidebar({ hiddenCount: 2 });

        flush();
        expect(
            screen.getByText(/2 restricted media items here are hidden from you/)
        ).toBeInTheDocument();
    });

    test("stop pointing once they are on screen", () => {
        sidebar({ hiddenCount: 2, filter: "restricted" });

        flush();
        expect(screen.queryByText(/hidden from you/)).not.toBeInTheDocument();
    });

    // nothing selected, nothing to clear
    test("hold back clearing overrides until something is selected", () => {
        sidebar();

        flush();
        expect(screen.getByRole("button", { name: "Clear Override" })).toBeDisabled();
    });

    test("ask to clear the overrides of what is selected", () => {
        const onClearOverride = vi.fn();

        sidebar({ selectedCount: 2, onClearOverride });
        fireEvent.click(screen.getByRole("button", { name: "Clear Override" }));

        flush();
        expect(onClearOverride).toHaveBeenCalledOnce();
    });

    test("hold back restricting and unrestricting until something is selected", () => {
        sidebar();

        flush();
        expect(screen.getByRole("button", { name: "Restrict" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Unrestrict" })).toBeDisabled();
    });

    /*
       A restriction applies to admins too, so one that leaves the admin group
       off can hide the photos from the person setting it. Ticked by default,
       so that takes a deliberate choice.
    */
    test("start a restriction with the admin group chosen", () => {
        const onRestrict = vi.fn();

        sidebar({ selectedCount: 2, onRestrict });

        flush();
        expect(photoAccess().getByLabelText("admin")).toBeChecked();
        expect(photoAccess().getByLabelText("friend")).not.toBeChecked();

        fireEvent.click(photoAccess().getByLabelText("friend"));
        fireEvent.click(screen.getByRole("button", { name: "Restrict" }));

        flush();
        expect(onRestrict).toHaveBeenCalledWith(["admin", "friend"].map(groupId));
    });

    test("cannot restrict to no groups at all", () => {
        sidebar({ selectedCount: 2 });

        fireEvent.click(photoAccess().getByLabelText("admin"));

        flush();
        expect(screen.getByRole("button", { name: "Restrict" })).toBeDisabled();
    });

    test("ask to unrestrict what is selected", () => {
        const onClearRestriction = vi.fn();

        sidebar({ selectedCount: 2, onClearRestriction });
        fireEvent.click(screen.getByRole("button", { name: "Unrestrict" }));

        flush();
        expect(onClearRestriction).toHaveBeenCalledOnce();
    });

    test("say why a restriction was refused", () => {
        sidebar({ restrictionMessages: ["One of those groups no longer exists."] });

        flush();
        expect(screen.getByText("One of those groups no longer exists.")).toBeInTheDocument();
    });
});

test("the remove card asks before anything is removed", () => {
    const onRemove = vi.fn();

    sidebar({ canRemove: true, selectedCount: 1, onRemove });
    fireEvent.click(card("Remove").getByRole("button", { name: "Remove from category" }));
    expect(onRemove).toHaveBeenCalled();
});

describe("the move card", () => {
    test("is for whoever runs the category, once something is chosen", () => {
        sidebar();
        expect(screen.queryByText("Move to another category")).not.toBeInTheDocument();
        cleanup();

        sidebar({ canRemove: true });
        expect(
            card("Move").getByRole("button", { name: "Move to another category" })
        ).toBeDisabled();
        cleanup();

        const onMove = vi.fn();

        sidebar({ canRemove: true, selectedCount: 2, onMove });
        fireEvent.click(card("Move").getByRole("button", { name: "Move to another category" }));
        expect(onMove).toHaveBeenCalled();
    });
});

describe("the category access card", () => {
    test("says who the category is shared with, and ticks them", () => {
        sidebar({ categoryGroups: ["admin", "friend"].map(groupId) });

        flush();
        expect(categoryAccess().getByText("admin, friend")).toBeInTheDocument();
        expect(categoryAccess().getByLabelText("admin")).toBeChecked();
        expect(categoryAccess().getByLabelText("friend")).toBeChecked();
        expect(categoryAccess().getByLabelText("demo")).not.toBeChecked();
    });

    // it acts on the category, so nothing has to be selected first
    test("saves the groups chosen, whatever is selected", () => {
        const onSaveCategoryGroups = vi.fn();

        sidebar({ selectedCount: 0, onSaveCategoryGroups });

        flush();
        expect(categoryAccess().getByRole("button", { name: "Save" })).toBeDisabled();

        fireEvent.click(categoryAccess().getByLabelText("demo"));
        fireEvent.click(categoryAccess().getByRole("button", { name: "Save" }));

        flush();
        expect(onSaveCategoryGroups).toHaveBeenCalledWith(["admin", "demo", "friend"].map(groupId));
    });

    test("puts the groups back on cancel", () => {
        sidebar();

        fireEvent.click(categoryAccess().getByLabelText("friend"));
        fireEvent.click(categoryAccess().getByRole("button", { name: "Cancel" }));

        flush();
        expect(categoryAccess().getByLabelText("friend")).toBeChecked();
        expect(categoryAccess().getByRole("button", { name: "Save" })).toBeDisabled();
    });

    // a category granted to nobody would be hidden from everyone
    test("cannot be shared with no one", () => {
        sidebar({ categoryGroups: ["admin"].map(groupId) });

        fireEvent.click(categoryAccess().getByLabelText("admin"));

        flush();
        expect(categoryAccess().getByRole("button", { name: "Save" })).toBeDisabled();
    });

    test("say why a change was refused", () => {
        sidebar({ categoryGroupsMessages: ["One of those groups no longer exists."] });

        flush();
        expect(
            categoryAccess().getByText("One of those groups no longer exists.")
        ).toBeInTheDocument();
    });

    describe("say how much an edit will change", () => {
        test("count the selection", () => {
            sidebar({ selectedCount: 3 });

            flush();
            expect(screen.getByText(/selected$/)).toHaveTextContent("3 media items selected");
            expect(screen.getAllByText("Applies to 3 selected media items.")).toHaveLength(2);
        });

        test("in the singular for one", () => {
            sidebar({ selectedCount: 1 });

            flush();
            expect(screen.getByText(/selected$/)).toHaveTextContent("1 media item selected");
            expect(screen.getAllByText("Applies to 1 selected media item.")).toHaveLength(2);
        });

        test("ask for a selection when there is none", () => {
            sidebar({ selectedCount: 0 });

            flush();
            expect(screen.getAllByText("Select media to apply this to.")).toHaveLength(2);
        });

        // still changed by the next edit, though nothing on screen shows them
        test("warn about selected photos the filter is hiding", () => {
            sidebar({ selectedCount: 3, selectedNotShownCount: 2 });

            flush();
            expect(screen.getByText(/not shown by this filter/)).toHaveTextContent(
                "2 of them are not shown by this filter."
            );
        });

        test("and say nothing about them when there are none", () => {
            sidebar({ selectedCount: 3 });

            flush();
            expect(screen.queryByText(/not shown by this filter/)).not.toBeInTheDocument();
        });
    });
});
