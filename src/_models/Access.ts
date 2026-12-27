import { Uuid } from "./Uuid";

/*
   Managing who may see and do what, as the API's /access routes answer.

   A group is who may *see* something, a role is what somebody may *do*, and
   neither implies the other.
*/

export interface SignIn {
    externalId: string;
    name: string;
    email: string;
    emailVerified: boolean;
    created: string;
}

// one of the reader's own
export interface OwnSignIn {
    externalId: string;
    name: string;
    email: string;
    created: string;
    // the one they are using now
    isCurrent: boolean;
    // false for one added since, until they say from another that it is theirs
    isConfirmed: boolean;
}

export interface SignInLink {
    token: string;
    expires: string;
}

export interface AccessUser {
    id: Uuid;
    name: string;
    email: string;
    created: string;
    disabledAt: string | null;
    isPrimaryAdmin: boolean;
    // the API decides this, so the rules are not written out twice
    canManage: boolean;
    // includes groups that people own, which AccessGroup does not list
    groupIds: Uuid[];
    roleIds: Uuid[];
    signIns: SignIn[];
}

// somebody who signed in, and has not been let in
export interface PendingSignIn extends SignIn {
    rejectedAt: string | null;
    // a user with the same address, who is not necessarily the same person
    emailUserId: Uuid | null;
}

// one of the site's own. `isAdmin` is the one that is shown everything, which is
// given and taken with the admin role
export interface AccessGroup {
    id: Uuid;
    name: string;
    isAdmin: boolean;
    categoryCount: number;
    restrictedMediaCount: number;
}

export interface Role {
    id: Uuid;
    name: string;
    description: string;
    // the admin role, which holds everything and cannot be changed
    isSystem: boolean;
    permissions: string[];
}

export interface Permission {
    code: string;
    label: string;
    description: string;
}

interface Named {
    id: Uuid;
    name: string;
}

export interface AuditEvent {
    id: Uuid;
    created: string;
    userName: string;
    action: string;
    // what is in it depends on the action
    detail: { from?: unknown; to?: unknown; email?: string };
}

const isNamedList = (value: unknown): value is Named[] =>
    Array.isArray(value) && value.every(v => typeof v === "object" && v !== null && "name" in v);

// "added a, b; removed c"
const describeChange = ({ from, to }: AuditEvent["detail"]) => {
    if (!isNamedList(from) || !isNamedList(to)) {
        return "";
    }

    const missingFrom = (those: Named[], these: Named[]) =>
        these.filter(x => !those.some(y => y.id === x.id)).map(x => x.name);
    const added = missingFrom(from, to);
    const removed = missingFrom(to, from);

    return [
        added.length > 0 ? `added ${added.join(", ")}` : "",
        removed.length > 0 ? `removed ${removed.join(", ")}` : ""
    ]
        .filter(Boolean)
        .join("; ");
};

// what happened to a user, for the line that then says who did it
export const describeUserEvent = ({ action, detail }: AuditEvent) => {
    switch (action) {
        case "user.approve":
            return "Let in";
        case "user.match_sign_in":
            return `First signed in, as ${detail.email ?? "the address given"}`;
        case "user.attach_sign_in":
            return `Given another sign-in, ${detail.email ?? ""}`;
        case "user.create":
            return "Set up";
        case "user.create_sign_in_link":
            return "Made a sign-in link";
        case "user.use_sign_in_link":
            return `Used a sign-in link, as ${detail.email ?? ""}`;
        case "user.add_sign_in":
            return `Added a sign-in, ${detail.email ?? ""}`;
        case "user.confirm_sign_in":
            return "Confirmed a sign-in as theirs";
        case "user.remove_sign_in":
            return `Removed a sign-in, ${detail.email ?? ""}`;
        case "user.disable":
            return "Disabled";
        case "user.enable":
            return "Enabled again";
        case "user.set_groups":
            return `Groups: ${describeChange(detail)}`;
        case "user.set_roles":
            return `Roles: ${describeChange(detail)}`;
        default:
            return action;
    }
};

const providers: Record<string, string> = {
    "google-oauth2": "Google",
    auth0: "a password",
    apple: "Apple",
    facebook: "Facebook",
    github: "GitHub",
    windowslive: "Microsoft"
};

// how they sign in: Auth0 puts it at the front of the id
export const describeProvider = (externalId: string) => {
    const [provider, id] = externalId.split("|");

    // an application has no provider - its id is a client's
    return id === undefined ? "an application" : (providers[provider!] ?? provider!);
};

export interface AccessDraft {
    groups: Uuid[];
    roles: Uuid[];
}

const same = (a: readonly Uuid[], b: readonly Uuid[]) =>
    a.length === b.length && a.every(id => b.includes(id));

/*
   What to send to save a user's access as drafted: only the lists that changed.

   Roles are saved first, and the admin role takes the admin group with it. The
   API refuses a list of groups that says otherwise, so the list sent has the
   admin group just when they will be in it by then. It also has only the site's
   groups - those that people own are not for this screen to change.
*/
export const changesToSave = (
    user: Pick<AccessUser, "groupIds" | "roleIds">,
    draft: AccessDraft,
    groups: readonly AccessGroup[],
    roles: readonly Role[]
): Partial<AccessDraft> => {
    const adminGroup = groups.find(g => g.isAdmin)?.id;
    const adminRole = roles.find(r => r.isSystem)?.id;
    const had = !!adminRole && user.roleIds.includes(adminRole);
    const has = !!adminRole && draft.roles.includes(adminRole);

    const choosable = (ids: readonly Uuid[]) =>
        ids.filter(id => groups.some(g => g.id === id && !g.isAdmin));
    const chosen = choosable(draft.groups);
    const current = choosable(user.groupIds);
    const inAdminGroup = has === had ? !!adminGroup && user.groupIds.includes(adminGroup) : has;

    return {
        ...(same(draft.roles, user.roleIds) ? {} : { roles: draft.roles }),
        ...(same(chosen, current)
            ? {}
            : { groups: inAdminGroup && adminGroup ? [...chosen, adminGroup] : chosen })
    };
};
