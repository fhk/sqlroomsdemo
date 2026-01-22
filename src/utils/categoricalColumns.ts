import {DuckDbConnector, escapeId} from '@sqlrooms/duckdb';

/**
 * Result of categorical column detection
 */
export type CategoricalColumnInfo = {
  name: string;
  values: string[];
};

/**
 * Detects categorical columns from a table schema.
 * A categorical column is a string/varchar column with low cardinality.
 *
 * @param connector - The DuckDB connector instance
 * @param tableName - The name of the table to analyze
 * @param maxCardinality - Maximum number of unique values for a column to be considered categorical (default: 50)
 * @returns Array of column names that are categorical
 */
export async function detectCategoricalColumns(
  connector: DuckDbConnector,
  tableName: string,
  maxCardinality: number = 50
): Promise<string[]> {
  const escapedTable = escapeId(tableName);

  // Get table schema to find string/varchar columns
  const schemaResult = await connector.queryJson<{
    column_name: string;
    column_type: string;
  }>(`DESCRIBE ${escapedTable}`);

  const schemaRows = Array.from(schemaResult);

  // Filter for string-like columns
  const stringColumns = schemaRows.filter((row) => {
    const type = row.column_type.toUpperCase();
    return (
      type.includes('VARCHAR') ||
      type.includes('CHAR') ||
      type.includes('STRING') ||
      type.includes('TEXT') ||
      type === 'ENUM'
    );
  });

  if (stringColumns.length === 0) {
    return [];
  }

  // Check cardinality for each string column
  const categoricalColumns: string[] = [];

  for (const col of stringColumns) {
    const escapedCol = escapeId(col.column_name);
    const countResult = await connector.queryJson<{count: number | bigint}>(
      `SELECT COUNT(DISTINCT ${escapedCol}) as count FROM ${escapedTable}`
    );

    const countRow = Array.from(countResult)[0];
    const count = Number(countRow?.count ?? 0);

    if (count <= maxCardinality && count > 0) {
      categoricalColumns.push(col.column_name);
    }
  }

  return categoricalColumns;
}

/**
 * Gets distinct values for a categorical column.
 * Handles NULL values by converting them to a placeholder string.
 *
 * @param connector - The DuckDB connector instance
 * @param tableName - The name of the table
 * @param columnName - The name of the column
 * @returns Array of distinct values (sorted alphabetically)
 */
export async function getDistinctValues(
  connector: DuckDbConnector,
  tableName: string,
  columnName: string
): Promise<string[]> {
  const escapedTable = escapeId(tableName);
  const escapedCol = escapeId(columnName);

  // Query distinct values, handling NULLs
  const result = await connector.queryJson<{value: string | null}>(
    `SELECT DISTINCT ${escapedCol} as value
     FROM ${escapedTable}
     WHERE ${escapedCol} IS NOT NULL
     ORDER BY ${escapedCol}`
  );

  const values = Array.from(result).map((row) => row.value ?? '');

  // Check if there are any NULL values in the column
  const nullResult = await connector.queryJson<{has_null: boolean}>(
    `SELECT COUNT(*) > 0 as has_null
     FROM ${escapedTable}
     WHERE ${escapedCol} IS NULL`
  );

  const hasNull = Array.from(nullResult)[0]?.has_null ?? false;

  // If there are NULLs, add a placeholder at the end
  if (hasNull) {
    values.push('(Empty)');
  }

  return values;
}

/**
 * Detects categorical columns and retrieves their distinct values.
 * This is a convenience function that combines detection and value retrieval.
 *
 * @param connector - The DuckDB connector instance
 * @param tableName - The name of the table to analyze
 * @param maxCardinality - Maximum cardinality for categorical detection (default: 50)
 * @returns Array of categorical column info with names and values
 */
export async function detectCategoricalColumnsWithValues(
  connector: DuckDbConnector,
  tableName: string,
  maxCardinality: number = 50
): Promise<CategoricalColumnInfo[]> {
  const columnNames = await detectCategoricalColumns(
    connector,
    tableName,
    maxCardinality
  );

  const columnsWithValues = await Promise.all(
    columnNames.map(async (name) => ({
      name,
      values: await getDistinctValues(connector, tableName, name),
    }))
  );

  return columnsWithValues;
}
