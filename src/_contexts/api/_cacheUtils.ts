import { Uuid } from "../../_models/Uuid";

/*
   A cached list with one entry changed, for a write that patches the caches
   rather than refetching them. Nothing else here needs care: query-core
   shares what did not change with the previous answer - a list nothing
   matched in comes back as the very same list - and Solid Query reconciles
   the rest into the store it serves by `id`, so only the changed tile redraws.
*/
export const patchById = <T extends { id: Uuid }>(items: T[], id: Uuid, changes: Partial<T>) =>
    items.map(item => (item.id === id ? { ...item, ...changes } : item));
