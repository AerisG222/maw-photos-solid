import { runWithOwner } from "solid-js";

/*
   Builds a router where no component owns it.

   A router writes its own state as it is built - the location it starts from,
   its first matches - and Solid 2 refuses writes made in a component body. The
   application's router is made inside AuthProvider all the same, so that it
   starts from wherever sign-in left the address bar; building it here, with no
   owner, keeps that. It lives as long as the page, and the reactive parts it
   needs it already keeps in roots of its own.
*/
export const unowned = <T>(build: () => T): T => runWithOwner(null, build);
