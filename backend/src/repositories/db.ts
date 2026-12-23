/** All database access is through SQL functions, so local dev and tests run the real migrations. */
export interface Db {
  call<T>(fn: string, args?: Record<string, unknown>): Promise<T[]>;
}

export interface MedicineRow {
  query_index: number;
  brand_name: string;
  generic_name: string | null;
  strength: string | null;
  dosage_form: string | null;
  manufacturer: string | null;
  is_demo: boolean;
  is_exact: boolean;
  similarity: number;
}
