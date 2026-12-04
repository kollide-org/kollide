import { unwrap } from './errors'

const client = () => import('./client').then((module) => module.supabase)

export type ReferenceTable = 'areas' | 'interests' | 'languages' | 'categories'

export interface ReferenceItem {
  id: number
  slug: string
  label: string
}

export interface Reference {
  byId: Record<ReferenceTable, Map<number, ReferenceItem>>
  byLabel: Record<ReferenceTable, Map<string, ReferenceItem>>
}

const labelKey = (label: string) => label.trim().toLowerCase()

let loading: Promise<Reference> | null = null

/**
 * The backend keeps areas, interests, languages and categories as reference rows with small ids;
 * the frontend uses their labels. Loaded once per page and shared by every adapter.
 */
export function reference(): Promise<Reference> {
  loading ??= (async () => {
    const supabase = await client()
    const load = async (table: ReferenceTable) =>
      unwrap(await supabase.from(table).select('id, slug, label').order('sort_order').order('label')) as ReferenceItem[]
    const tables = ['areas', 'interests', 'languages', 'categories'] as const
    const rows = await Promise.all(tables.map(load))
    const result = { byId: {}, byLabel: {} } as Reference
    tables.forEach((table, index) => {
      result.byId[table] = new Map(rows[index].map((row) => [row.id, row]))
      result.byLabel[table] = new Map(rows[index].map((row) => [labelKey(row.label), row]))
    })
    return result
  })().catch((error: unknown) => {
    loading = null
    throw error
  })
  return loading
}

/** The labels for a list of ids, skipping ids that are no longer listed. */
export function labelsOf(ref: Reference, table: ReferenceTable, ids: readonly number[]): string[] {
  return ids.flatMap((id) => {
    const row = ref.byId[table].get(id)
    return row ? [row.label] : []
  })
}

/** The id for a label, or `null` when the backend has no such row. */
export function idOf(ref: Reference, table: ReferenceTable, label: string): number | null {
  return ref.byLabel[table].get(labelKey(label))?.id ?? null
}
