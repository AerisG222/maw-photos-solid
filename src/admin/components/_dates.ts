const days = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const moments = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export const formatDate = (date: string) => days.format(new Date(date));

export const formatMoment = (date: string) => moments.format(new Date(date));
