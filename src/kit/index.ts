import content from '../../public/kit/content.json';

export interface KitShop {
  name: string
  price: string
  url: string
}

export interface KitItem {
  id: string
  name: string
  // Shorter name for small screens
  label: string
  role: string
  note: string
  spec: string[][]
  shops: KitShop[]
  // When prices were last checked, e.g., 'December 2026'
  checked: string
  shootDay: boolean
  hidden: boolean
  // Where the page draws it. Only items with a 3D shape leave the list
  place: string
}

export const KIT_DEFAULTS: KitItem[] = content.items;

const MAX_ITEMS = 100;
const MAX_ROWS = 20;

const text = (value: unknown, max = 200) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

const list = (value: unknown): unknown[] =>
  Array.isArray(value) ? value.slice(0, MAX_ROWS) : [];

export const isKitUrlValid = (url: string) => {
  try {
    return ['http:', 'https:'].includes(new URL(url).protocol);
  } catch {
    return false;
  }
};

// Items built into the page can be hidden but not removed
export const isKitItemBuiltIn = (id: string) =>
  KIT_DEFAULTS.some(item => item.id === id);

export const getKitItemError = ({ name, shops }: KitItem) => {
  if (!name.trim()) { return 'Add a name'; }
  if (shops.some(({ name, price, url }) =>
    // Blank rows are dropped when saving
    (name.trim() || price.trim() || url.trim()) &&
    (!name.trim() || !isKitUrlValid(url.trim())),
  )) {
    return 'Each shop needs a name and a full link, starting with https://';
  }
};

// Anything could be in the request or database, so rebuild every item
export const parseKitItems = (value: unknown): KitItem[] => {
  const ids = new Set<string>();
  return (Array.isArray(value) ? value.slice(0, MAX_ITEMS) : [])
    .flatMap(raw => {
      const id = text(raw?.id, 40);
      const name = text(raw?.name);
      if (!/^[a-z0-9-]+$/.test(id) || ids.has(id) || !name) { return []; }
      ids.add(id);
      return [{
        id,
        name,
        label: text(raw.label, 40),
        role: text(raw.role),
        note: text(raw.note, 600),
        spec: list(raw.spec)
          .map(row => list(row))
          .map(([label, detail]) => [text(label, 60), text(detail)])
          .filter(([label, detail]) => label && detail),
        shops: list(raw.shops)
          .map(shop => shop as Partial<KitShop> | null)
          .map(shop => ({
            name: text(shop?.name, 60),
            price: text(shop?.price, 40),
            url: text(shop?.url, 1000),
          }))
          .filter(({ name, url }) => name && isKitUrlValid(url)),
        checked: text(raw.checked, 40),
        shootDay: raw.shootDay === true,
        hidden: raw.hidden === true,
        place: KIT_DEFAULTS.find(item => item.id === id)?.place ?? 'list',
      }];
    });
};

// Saved items win. Anything since added to content.json goes at the end
export const mergeKitItems = (saved: unknown): KitItem[] => {
  const items = parseKitItems(saved);
  return items.concat(
    KIT_DEFAULTS.filter(({ id }) => !items.some(item => item.id === id)),
  );
};

// Escape '<' so content can't close the script tag it's written into
export const addKitItemsToHtml = (html: string, items: KitItem[]) =>
  html.replace('/*KIT_CONTENT*/', () =>
    `window.KIT_CONTENT=${JSON.stringify({ items })
      .replace(/</g, '\\u003c')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029')}`);
