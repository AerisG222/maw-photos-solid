const days = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export const formatDate = (date: string) => days.format(new Date(date));
