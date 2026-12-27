import { IS_BUILDING } from '@/app/config';
import { addKitItemsToHtml, KIT_DEFAULTS } from '@/kit';
import { getKitItems } from '@/kit/query';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Standalone page: public/kit/index.html, served at /kit
// Rebuilt when saved from /admin/kit, and hourly as a fallback
export const dynamic = 'force-static';
export const revalidate = 3600;

export async function GET() {
  const [html, items] = await Promise.all([
    readFile(path.join(process.cwd(), 'public/kit/index.html'), 'utf8'),
    getKitItems().catch(error => {
      // Don't block a deploy. Later failures keep the last good page
      if (IS_BUILDING) { return KIT_DEFAULTS; }
      throw error;
    }),
  ]);
  return new Response(addKitItemsToHtml(html, items), {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
