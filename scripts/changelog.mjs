/** Leest CHANGELOG.md en geeft [{ version, date, changes }] terug, nieuwste eerst. */
export function parseChangelog(md) {
  const out = []
  for (const line of md.split(/\r?\n/)) {
    const h = line.match(/^## \[(\d+\.\d+\.\d+)\] - (\d{4}-\d{2}-\d{2})\s*$/)
    if (h) out.push({ version: h[1], date: h[2], changes: [] })
    else if (out.length && line.startsWith('- ')) out[out.length - 1].changes.push(line.slice(2).trim())
  }
  return out
}
