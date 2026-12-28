import { AccessGroup, AccessUser, PendingSignIn, Role } from "../_models/Access";
import { Uuid } from "../_models/Uuid";
import { answering } from "./api";

export const id = (name: string) => `id-${name}` as Uuid;

const group = (name: string, over: Partial<AccessGroup> = {}): AccessGroup => ({
    id: id(name),
    name,
    isAdmin: false,
    categoryCount: 0,
    restrictedMediaCount: 0,
    ...over
});

export const groups = [
    group("admin", { isAdmin: true, categoryCount: 9 }),
    group("family", { categoryCount: 4 }),
    group("unused")
];

export const roles: Role[] = [
    {
        id: id("admin-role"),
        name: "admin",
        description: "May do everything",
        isSystem: true,
        permissions: ["category:create", "gps:edit", "user:manage"]
    },
    {
        id: id("contributor"),
        name: "contributor",
        description: "Creates categories",
        isSystem: false,
        permissions: ["category:create"]
    }
];

export const user = (name: string, over: Partial<AccessUser> = {}): AccessUser => ({
    id: id(name),
    name,
    email: `${name}@example.test`,
    created: "2026-12-01T12:00:00Z",
    disabledAt: null,
    isPrimaryAdmin: false,
    canManage: true,
    groupIds: [],
    roleIds: [],
    signIns: [],
    ...over
});

export const pendingSignIn = (name: string, over: Partial<PendingSignIn> = {}): PendingSignIn => ({
    externalId: `google-oauth2|${name}`,
    name,
    email: `${name}@example.test`,
    emailVerified: true,
    created: "2026-12-20T12:00:00Z",
    rejectedAt: null,
    emailUserId: null,
    ...over
});

interface Served {
    users: AccessUser[];
    pending?: PendingSignIn[];
    history?: unknown[];
    // answers a write, once given; 204 otherwise
    write?: (path: string) => unknown;
}

// the /access routes. Returns what was written, as `METHOD path` and the body sent
export const servingAccess = (served: Served) => {
    const written: [request: string, body: unknown][] = [];

    answering((path, init) => {
        if (init?.method !== undefined && init.method !== "GET") {
            written.push([
                `${init.method} ${path}`,
                init.body ? (JSON.parse(init.body as string) as unknown) : undefined
            ]);

            return served.write?.(path) ?? new Response(null, { status: 204 });
        }

        if (path.startsWith("access/audit")) {
            return { results: served.history ?? [], hasMoreResults: false, nextOffset: 0 };
        }

        return {
            "access/users": served.users,
            "access/pending": served.pending ?? [],
            "access/groups": groups,
            "access/share-requests": [],
            "access/roles": roles,
            "access/permissions": [
                { code: "category:create", label: "Create categories", description: "a" },
                { code: "gps:edit", label: "Edit GPS", description: "b" },
                { code: "user:manage", label: "Manage users", description: "c" }
            ]
        }[path];
    });

    return written;
};

export const refusal = (status: number, detail: string) =>
    new Response(JSON.stringify({ status, detail }), { status });
