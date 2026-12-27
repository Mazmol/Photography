import { HAS_DATABASE } from '@/app/config';
import { sql } from '@/platforms/postgres';
import { KIT_DEFAULTS, KitItem, mergeKitItems } from '.';

const KIT_ID = 1;

const isTableMissing = (error: unknown) =>
  /relation "kit" does not exist/i.test(`${error}`);

const createKitTable = () => sql`
  CREATE TABLE IF NOT EXISTS kit (
    id SERIAL PRIMARY KEY,
    items JSONB NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
  )
`;

// The table is created on first save. Until then, use the built-in content
export const getKitItems = async (): Promise<KitItem[]> => {
  if (!HAS_DATABASE) { return KIT_DEFAULTS; }
  try {
    const { rows } = await sql`SELECT items FROM kit WHERE id = ${KIT_ID}`;
    return mergeKitItems(rows[0]?.items);
  } catch (error) {
    if (isTableMissing(error)) { return KIT_DEFAULTS; }
    throw error;
  }
};

export const upsertKitItems = async (items: KitItem[]) => {
  const upsert = () => sql`
    INSERT INTO kit (id, items) VALUES (${KIT_ID}, ${JSON.stringify(items)})
    ON CONFLICT (id) DO UPDATE SET
      items = EXCLUDED.items,
      updated_at = CURRENT_TIMESTAMP
  `;
  try {
    await upsert();
  } catch (error) {
    if (!isTableMissing(error)) { throw error; }
    await createKitTable();
    await upsert();
  }
};
