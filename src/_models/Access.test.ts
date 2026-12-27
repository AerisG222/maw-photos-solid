import { describe, expect, test } from "vitest";

import { groups, id, roles, user } from "../_testing/access";
import { AuditEvent, changesToSave, describeProvider, describeUserEvent } from "./Access";

const change = (
    before: { groups?: string[]; roles?: string[] },
    after: { groups?: string[]; roles?: string[] }
) =>
    changesToSave(
        user("anna", {
            groupIds: (before.groups ?? []).map(id),
            roleIds: (before.roles ?? []).map(id)
        }),
        { groups: (after.groups ?? []).map(id), roles: (after.roles ?? []).map(id) },
        groups,
        roles
    );

describe("saving what somebody can see and do", () => {
    test("nothing changed is nothing to send, whatever the order", () => {
        expect(change({ groups: ["family", "unused"] }, { groups: ["unused", "family"] })).toEqual(
            {}
        );
    });

    test("only what changed is sent", () => {
        expect(
            change({ groups: ["family"] }, { groups: ["family"], roles: ["contributor"] })
        ).toEqual({ roles: [id("contributor")] });
        expect(change({ groups: ["family"] }, {})).toEqual({ groups: [] });
    });

    // the API gives and takes the admin group with the role, and refuses a list without it
    test("the admin group is in the list just when the admin role puts them in it", () => {
        const admin = { groups: ["admin"], roles: ["admin-role"] };

        expect(change({}, { groups: ["family"], roles: ["admin-role"] })).toEqual({
            roles: [id("admin-role")],
            groups: [id("family"), id("admin")]
        });
        expect(change({}, { roles: ["admin-role"] })).toEqual({ roles: [id("admin-role")] });
        expect(change(admin, { ...admin, groups: ["admin", "family"] })).toEqual({
            groups: [id("family"), id("admin")]
        });
        expect(change(admin, { groups: ["admin", "family"] })).toEqual({
            roles: [],
            groups: [id("family")]
        });
    });

    test("a group that somebody owns is left alone, and not sent", () => {
        expect(change({ groups: ["annas"] }, { groups: ["annas"] })).toEqual({});
    });
});

test("says how somebody signs in", () => {
    expect(describeProvider("google-oauth2|123")).toBe("Google");
    expect(describeProvider("samlp|123")).toBe("samlp");
    expect(describeProvider("abc@clients")).toBe("an application");
});

test("says what was changed about somebody", () => {
    const event = (action: string, detail: AuditEvent["detail"]) =>
        describeUserEvent({ id: id("e"), created: "", userName: "", action, detail });
    const named = (...names: string[]) => names.map(name => ({ id: id(name), name }));

    expect(event("user.set_groups", { from: named("a", "b"), to: named("b", "c", "d") })).toBe(
        "Groups changed: added c, d; removed a."
    );
    expect(event("user.set_roles", { from: named("a"), to: [] })).toBe("Roles changed: removed a.");
    expect(event("user.disable", {})).toBe("Disabled, and shut out of the site.");
    expect(event("something.new", {})).toBe("something.new");

    const github = { externalId: "github|1", email: "anna@example.test" };

    expect(event("user.add_sign_in", github)).toBe(
        "Can now also sign in with GitHub (anna@example.test). It was added from their own settings."
    );
    expect(event("user.confirm_sign_in", { ...github, using: "google-oauth2|2" })).toBe(
        "Said that signing in with GitHub (anna@example.test) is really them, while signed in with Google."
    );
    expect(event("user.accept_invitation", { ...github, invitedBy: "Mike" })).toBe(
        "Joined by accepting an invitation from Mike, signing in with GitHub (anna@example.test)."
    );
    // as it was recorded before 2026-12-27
    expect(event("user.confirm_sign_in", { externalId: "github|1" })).toBe(
        "Said that signing in with GitHub is really them, while signed in another way."
    );
});
