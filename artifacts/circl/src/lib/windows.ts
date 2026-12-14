export type Commitment = {
  name: string;
  day: string;
  time: string;
  length: number;
  weekly: boolean;
  skip: string[];
};
export function localDay(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
// Advance civil dates rather than adding a fixed number of elapsed hours.
export function agenda(items: Commitment[], now: Date) {
  const rows = items
    .flatMap((item, index) => {
      const start = new Date(item.day + "T" + item.time);
      if (item.weekly && +start < +now - 86400000) {
        const weeks = Math.max(0, Math.floor((+now - +start) / 604800000) - 1);
        start.setDate(start.getDate() + weeks * 7);
      }
      const entries = [];
      for (let i = 0; i < (item.weekly ? 16 : 1); i++) {
        const day = localDay(start),
          end = +start + item.length * 60000;
        if (end > +now && !item.skip.includes(day))
          entries.push({ name: item.name, day, start: +start, end, index });
        start.setDate(start.getDate() + 7);
      }
      return entries;
    })
    .sort((a, b) => a.start - b.start);
  let until = +now;
  for (const row of rows) {
    if (row.start > until) break;
    until = Math.max(until, row.end);
  }
  return { rows, until, next: rows.find((r) => r.start > until) };
}
