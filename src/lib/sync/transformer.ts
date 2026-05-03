// lib/sync/transformer.ts

/**
 * Serializers for converting rich JS types → SQLite-compatible values.
 *
 * Used by `buildSerializer` inside powersync-collections.ts.
 * Each function handles `null | undefined` gracefully.
 */
export const serializers = {
  /** Date → ISO-8601 string */
  date: (value: Date | null | undefined): string | null =>
    value?.toISOString() ?? null,

  /** boolean → SQLite INTEGER (1 / 0) */
  boolean: (value: boolean | null | undefined): number | null =>
    value === true ? 1 : value === false ? 0 : null,

  /** Any object → JSON string */
  json: (value: unknown): string | null =>
    value != null ? JSON.stringify(value) : null,
};
