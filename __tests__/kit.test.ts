import {
  addKitItemsToHtml,
  KIT_DEFAULTS,
  mergeKitItems,
  parseKitItems,
} from '@/kit';

const ITEM = { ...KIT_DEFAULTS[0], id: 'new-item', name: 'New' };

describe('Kit', () => {
  it('leaves built-in content unchanged', () => {
    expect(parseKitItems(KIT_DEFAULTS)).toEqual(KIT_DEFAULTS);
  });
  it('drops unsafe links and malformed items', () => {
    const [item, ...rest] = parseKitItems([{
      ...ITEM,
      shops: [
        { name: 'Bad', price: '', url: 'javascript:alert(1)' },
        { name: 'Good', price: '£1', url: 'https://example.com' },
        null,
      ],
    }, ITEM, null, { id: 'No Name' }]);
    expect(rest).toHaveLength(0);
    expect(item.shops.map(({ name }) => name)).toEqual(['Good']);
    // New items have no 3D shape
    expect(item.place).toBe('list');
  });
  it('keeps saved order and adds missing built-in items', () => {
    const items = mergeKitItems([ITEM]);
    expect(items[0].id).toBe('new-item');
    expect(items).toHaveLength(KIT_DEFAULTS.length + 1);
  });
  it('cannot close the script tag', () => {
    const html = addKitItemsToHtml(
      '<script>/*KIT_CONTENT*/</script>',
      [{ ...ITEM, name: '</script>$&' }],
    );
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(html).toContain('$&');
  });
});
