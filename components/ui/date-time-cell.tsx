/**
 * A table cell's date and time: the day on top, the time under it, both in the table's text colour.
 * Takes the text the table already formats ("21.12.2026 09:13" or "21.12.2026, 09:13"), so each
 * table keeps its own time zone.
 */
export function DateTimeCell({ text }: { text: string }) {
  const match = /^(.*?),?\s+(\d{1,2}:\d{2}(?::\d{2})?)$/.exec(text.trim())
  if (!match) return <span className="tabular-nums">{text}</span>
  return (
    <span className="block leading-tight tabular-nums">
      <span className="block">{match[1]}</span>
      <span className="mt-0.5 block text-xs">{match[2]}</span>
    </span>
  )
}
