/*
   A state type with its `readonly` taken off, for the store that holds it.

   The state a context hands out is read-only to its consumers, but a Solid 2
   store is written by assigning to the draft its setter passes in - so the
   provider's own store is typed writable, and handed out as the read-only one.
*/
export type Writable<T> = { -readonly [K in keyof T]: T[K] };
