import { parseISO } from "date-fns";

const days = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const moments = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export const formatDate = (date: string) => days.format(new Date(date));

export const formatMoment = (date: string) => moments.format(new Date(date));

// a date with no time, like 2027-07-04: read as a moment it would be midnight in London, and
// so the day before for anybody west of there
export const formatDay = (date: string) => days.format(parseISO(date));
