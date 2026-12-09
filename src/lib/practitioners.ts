/**
 * Practitioner service offering (map #14 / ticket #17).
 *
 * Services are OPT-OUT: a practitioner offers every *active* service except the
 * ones listed in their `excludedServices`. An empty/absent exclusion list means
 * they offer everything, and a service added to the catalog later is
 * auto-offered unless it is explicitly excluded.
 *
 * This helper is pure (no Payload dependency) and unit-testable. Consumers — the
 * booking picker (#18) and per-practitioner availability (#16) — call it with
 * the active-service list and a practitioner's `excludedServices`.
 */

/** A Payload relationship value: an id, a populated doc, or null/undefined. */
export type RelationshipValue =
  | number
  | string
  | { id: number | string }
  | null
  | undefined

/** Normalise a relationship value to its id, or `null` when there is none. */
export function relationshipId(value: RelationshipValue): number | string | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'object') return value.id
  return value
}

/**
 * The services a practitioner offers: all `activeServices` minus the ones in
 * `excludedServices`. `excludedServices` may be ids or populated docs (as
 * Payload returns a `hasMany` relationship at any depth); an empty or absent
 * list excludes nothing. Order of `activeServices` is preserved.
 */
export function offeredServices<S extends { id: number | string }>(
  activeServices: S[],
  excludedServices: RelationshipValue[] | null | undefined,
): S[] {
  const excludedIds = new Set<number | string>(
    (excludedServices ?? [])
      .map(relationshipId)
      .filter((id): id is number | string => id !== null),
  )
  return activeServices.filter((service) => !excludedIds.has(service.id))
}
