import type { AuthContextValue } from "../_contexts/AuthContext";

/*
   A value for `<AuthContext value={…}>`, standing in for a signed-in reader.

   The real provider hangs its children off an async Auth0 client, so under test
   it renders nothing at all. What a component wants from it is nearly always
   whether the reader is signed in and whether they are an administrator, so
   that is what is supplied, with whatever else a test needs laid over it.
*/
export const signedIn = (state: object = {}): AuthContextValue =>
    [
        { isLoggedIn: true, user: undefined, accountStatus: undefined, ...state },
        {
            login: () => Promise.resolve(),
            logout: () => Promise.resolve(),
            getToken: () => Promise.resolve("token"),
            getIdToken: () => Promise.resolve("id-token")
        }
    ] as unknown as AuthContextValue;
