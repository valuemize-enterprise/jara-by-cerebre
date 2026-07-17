export type ColumnMapping =
  | { type: "skip" }
  | { type: "email" }
  | { type: "firstName" }
  | { type: "lastName" }
  | { type: "existingField"; definitionId: string }
  | { type: "newField"; label: string };
