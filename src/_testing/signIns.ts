import { OwnSignIn } from "../_models/Access";

export const ownSignIn = (name: string, over: Partial<OwnSignIn> = {}): OwnSignIn => ({
    externalId: `google-oauth2|${name}`,
    name,
    email: `${name}@example.test`,
    created: "2026-12-20T12:00:00Z",
    isCurrent: false,
    isConfirmed: true,
    ...over
});
