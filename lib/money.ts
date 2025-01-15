/** Money is stored as integer cents everywhere. These helpers convert at the edges. */

export function formatCents(cents: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(cents / 100)
}

/** Parses a user-entered dollar string (e.g. "12.50") into integer cents. */
export function parseDollarsToCents(value: string): number | null {
  const trimmed = value.trim().replace(/[$,]/g, "")
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null
  const [whole, frac = ""] = trimmed.split(".")
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, "0"))
  return Number.isFinite(cents) ? cents : null
}
