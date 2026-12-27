import { Group } from "../_models/Group";
import { Uuid } from "../_models/Uuid";

// a group of the site's own whose id is not its name, so a test notices one used as the other
export const siteGroup = (name: string): Group => ({ id: groupId(name), name, ownerId: null });

export const groupId = (name: string) => `id-${name}` as Uuid;
