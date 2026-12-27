import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Standalone page: public/kit/index.html, served at /kit
export const dynamic = 'force-static';

export async function GET() {
  const html = await readFile(
    path.join(process.cwd(), 'public/kit/index.html'),
    'utf8',
  );
  return new Response(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
