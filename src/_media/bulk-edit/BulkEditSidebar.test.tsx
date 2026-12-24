import { flush } from "solid-js";
import { cleanup, render, screen, within, fireEvent } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";

import { MediaBreakpointProvider } from "../../_contexts/MediaBreakpointContext";
import BulkEditSidebar from "./BulkEditSidebar";
import { BulkEditFilter } from "./BulkEditFilterCard";
import { atWidth } from "../../_testing/breakpoints";
import { ApiProvider } from "../../_testing/api";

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
    selectedCount?: number;
    selectedNotShownCount?: number;
    onClearOverride?: () => void;
    onRestrict?: (roles: string[]) => void;
    onClearRestriction?: () => void;
    restrictionMessages?: string[];
    hiddenCount?: number;
    filter?: BulkEditFilter;
    categoryRoles?: string[];
    onSaveCategoryRoles?: (roles: string[]) => void;
    categoryRolesMessages?: string[];
}

const sidebar = ({
    selectedCount = 0,
    selectedNotShownCount = 0,
    onClearOverride = () => undefined,
    onRestrict = () => undefined,
    onClearRestriction = () => undefined,
    restrictionMessages = [],
    hiddenCount = 0,
    filter = "all",
    categoryRoles = ["admin", "friend"],
    onSaveCategoryRoles = () => undefined,
    categoryRolesMessages = []
}: SidebarOptions = {}) => {
    atWidth(1280);

    // the access cards' boundaries ask the query client to retry what failed
    return render(() => (
        <ApiProvider>
            <MediaBreakpointProvider>
                <BulkEditSidebar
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
                    roles={["admin", "demo", "friend"]}
                    onRestrict={onRestrict}
                    onClearRestriction={onClearRestriction}
                    isRestrictionPending={false}
                    restrictionMessages={restrictionMessages}
                    categoryRoles={categoryRoles}
                    onSaveCategoryRoles={onSaveCategoryRoles}
                    isCategoryRolesPending={false}
                    categoryRolesMessages={categoryRolesMessages}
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
   One card's controls. The two access cards offer the same role checkboxes,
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

const photoAccess = () => card("Photo Access");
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

    test("offer every filter as one choice", () => {
        sidebar();

        flush();
        expect(screen.getByLabelText("All Photos")).toBeChecked();
        expect(screen.getByLabelText("Photos without GPS Data")).not.toBeChecked();
        expect(screen.getByLabelText("Photos with a GPS Override")).not.toBeChecked();
        expect(screen.getByLabelText("Restricted Photos")).not.toBeChecked();
    });

    /*
       A photo restricted to roles the admin does not hold is missing from the
       grid they normally see, so without this nothing would say it exists.
    */
    test("point out restricted photos hidden from you", () => {
        sidebar({ hiddenCount: 2 });

        flush();
        expect(
            screen.getByText(/2 restricted photos here are hidden from you/)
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
       A restriction applies to admins too, so one that leaves the admin role
       off can hide the photos from the person setting it. Ticked by default,
       so that takes a deliberate choice.
    */
    test("start a restriction with the admin role chosen", () => {
        const onRestrict = vi.fn();

        sidebar({ selectedCount: 2, onRestrict });

        flush();
        expect(photoAccess().getByLabelText("admin")).toBeChecked();
        expect(photoAccess().getByLabelText("friend")).not.toBeChecked();

        fireEvent.click(photoAccess().getByLabelText("friend"));
        fireEvent.click(screen.getByRole("button", { name: "Restrict" }));

        flush();
        expect(onRestrict).toHaveBeenCalledWith(["admin", "friend"]);
    });

    test("cannot restrict to no roles at all", () => {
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
        sidebar({ restrictionMessages: ["There is no role named nope."] });

        flush();
        expect(screen.getByText("There is no role named nope.")).toBeInTheDocument();
    });
});

describe("the category access card", () => {
    test("says who the category is shared with, and ticks them", () => {
        sidebar({ categoryRoles: ["admin", "friend"] });

        flush();
        expect(categoryAccess().getByText("admin, friend")).toBeInTheDocument();
        expect(categoryAccess().getByLabelText("admin")).toBeChecked();
        expect(categoryAccess().getByLabelText("friend")).toBeChecked();
        expect(categoryAccess().getByLabelText("demo")).not.toBeChecked();
    });

    // it acts on the category, so nothing has to be selected first
    test("saves the roles chosen, whatever is selected", () => {
        const onSaveCategoryRoles = vi.fn();

        sidebar({ selectedCount: 0, onSaveCategoryRoles });

        flush();
        expect(categoryAccess().getByRole("button", { name: "Save" })).toBeDisabled();

        fireEvent.click(categoryAccess().getByLabelText("demo"));
        fireEvent.click(categoryAccess().getByRole("button", { name: "Save" }));

        flush();
        expect(onSaveCategoryRoles).toHaveBeenCalledWith(["admin", "demo", "friend"]);
    });

    test("puts the roles back on cancel", () => {
        sidebar();

        fireEvent.click(categoryAccess().getByLabelText("friend"));
        fireEvent.click(categoryAccess().getByRole("button", { name: "Cancel" }));

        flush();
        expect(categoryAccess().getByLabelText("friend")).toBeChecked();
        expect(categoryAccess().getByRole("button", { name: "Save" })).toBeDisabled();
    });

    // a category granted to nobody would be hidden from everyone
    test("cannot be shared with no one", () => {
        sidebar({ categoryRoles: ["admin"] });

        fireEvent.click(categoryAccess().getByLabelText("admin"));

        flush();
        expect(categoryAccess().getByRole("button", { name: "Save" })).toBeDisabled();
    });

    test("say why a change was refused", () => {
        sidebar({ categoryRolesMessages: ["There is no role named nope."] });

        flush();
        expect(categoryAccess().getByText("There is no role named nope.")).toBeInTheDocument();
    });

    describe("say how much an edit will change", () => {
        test("count the selection", () => {
            sidebar({ selectedCount: 3 });

            flush();
            expect(screen.getByText(/selected$/)).toHaveTextContent("3 photos selected");
            expect(screen.getAllByText("Applies to 3 selected photos.")).toHaveLength(2);
        });

        test("in the singular for one", () => {
            sidebar({ selectedCount: 1 });

            flush();
            expect(screen.getByText(/selected$/)).toHaveTextContent("1 photo selected");
            expect(screen.getAllByText("Applies to 1 selected photo.")).toHaveLength(2);
        });

        test("ask for a selection when there is none", () => {
            sidebar({ selectedCount: 0 });

            flush();
            expect(screen.getAllByText("Select photos to apply this to.")).toHaveLength(2);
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
