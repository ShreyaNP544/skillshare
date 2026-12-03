const stamp = (d: Date) =>
  d
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
const escapeText = (s: string) =>
  s.replace(/[;,]/g, (c) => `\${c}`).replace(/\n/g, "\n");

export function buildIcs(e: {
  uid: string;
  title: string;
  description: string;
  location?: string | null;
  start: Date;
  end: Date;
}) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CampusBridge//EN",
    "BEGIN:VEVENT",
    `UID:${e.uid}@campusbridge`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(e.start)}`,
    `DTEND:${stamp(e.end)}`,
    `SUMMARY:${escapeText(e.title)}`,
    `DESCRIPTION:${escapeText(e.description)}`,
    e.location ? `LOCATION:${escapeText(e.location)}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
}
