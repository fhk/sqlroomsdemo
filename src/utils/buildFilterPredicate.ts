import {escapeId} from '@sqlrooms/duckdb';

/**
 * Special value used to represent NULL/empty values in the filter UI
 */
export const EMPTY_VALUE_PLACEHOLDER = '(Empty)';

/**
 * Escapes a string value for use in SQL queries.
 * Handles single quotes by doubling them.
 *
 * @param value - The string value to escape
 * @returns Escaped string safe for SQL
 */
export function escapeStringValue(value: string): string {
  return value.replace(/'/g, "''");
}

/**
 * Builds a SQL predicate for categorical filters.
 * Returns null if no filters are active (empty selection = show all).
 *
 * @param filters - Record of column names to selected values
 * @returns SQL predicate string or null if no filters active
 *
 * @example
 * // Single column filter
 * buildCategoricalPredicate({ Region: ['California', 'Nevada'] })
 * // Returns: "Region" IN ('California', 'Nevada')
 *
 * @example
 * // Multiple column filters
 * buildCategoricalPredicate({
 *   Region: ['California'],
 *   Type: ['Earthquake', 'Tremor']
 * })
 * // Returns: "Region" IN ('California') AND "Type" IN ('Earthquake', 'Tremor')
 *
 * @example
 * // Empty filter (no selection = show all)
 * buildCategoricalPredicate({})
 * // Returns: null
 */
export function buildCategoricalPredicate(
  filters: Record<string, string[]>
): string | null {
  const predicates: string[] = [];

  for (const [column, values] of Object.entries(filters)) {
    // Skip empty selections (show all)
    if (!values || values.length === 0) {
      continue;
    }

    const escapedColumn = escapeId(column);

    // Check if the selection includes the empty/null placeholder
    const hasEmptyValue = values.includes(EMPTY_VALUE_PLACEHOLDER);
    const nonEmptyValues = values.filter((v) => v !== EMPTY_VALUE_PLACEHOLDER);

    if (hasEmptyValue && nonEmptyValues.length === 0) {
      // Only NULL values selected
      predicates.push(`${escapedColumn} IS NULL`);
    } else if (hasEmptyValue) {
      // Both NULL and non-NULL values selected
      const escapedValues = nonEmptyValues
        .map((v) => `'${escapeStringValue(v)}'`)
        .join(', ');
      predicates.push(
        `(${escapedColumn} IN (${escapedValues}) OR ${escapedColumn} IS NULL)`
      );
    } else {
      // Only non-NULL values selected
      const escapedValues = nonEmptyValues
        .map((v) => `'${escapeStringValue(v)}'`)
        .join(', ');
      predicates.push(`${escapedColumn} IN (${escapedValues})`);
    }
  }

  if (predicates.length === 0) {
    return null;
  }

  return predicates.join(' AND ');
}

/**
 * Combines a categorical filter predicate with an existing filter.
 * Useful for combining with Mosaic brush selections.
 *
 * @param categoricalPredicate - The categorical filter predicate (or null)
 * @param existingFilter - An existing filter predicate (or null)
 * @returns Combined predicate string or null if both are null
 */
export function combineFilters(
  categoricalPredicate: string | null,
  existingFilter: string | null
): string | null {
  if (!categoricalPredicate && !existingFilter) {
    return null;
  }
  if (!categoricalPredicate) {
    return existingFilter;
  }
  if (!existingFilter) {
    return categoricalPredicate;
  }
  return `(${categoricalPredicate}) AND (${existingFilter})`;
}
