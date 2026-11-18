/*
   Runs `then` once a mutation has succeeded.

   Solid Query 6 has one `mutate`, returning a promise, in place of v5's
   `mutate(vars, { onSuccess })` and `mutateAsync`. A refusal is already on the
   mutation's `error` for the form to show, so here it is only kept from
   surfacing as an unhandled rejection.
*/
export const afterSuccess = <T>(saving: Promise<T>, then: (data: T) => void) => {
    saving.then(then, () => undefined);
};
