/** "Relationship Manager" → "relationship_manager". Used for custom
 * field keys, both when created manually and when created on the
 * fly during Excel import. */
export function slugify(label: string): string {
  return label
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "field";
}
