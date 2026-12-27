'use client';

import { PATH_KIT } from '@/app/path';
import FieldsetWithStatus from '@/components/FieldsetWithStatus';
import LoaderButton from '@/components/primitives/LoaderButton';
import { toastSuccess, toastWarning } from '@/toast';
import { clsx } from 'clsx/lite';
import { useEffect, useState, useTransition } from 'react';
import {
  FiArrowDown,
  FiArrowUp,
  FiChevronDown,
  FiPlus,
  FiTrash2,
  FiX,
} from 'react-icons/fi';
import { getKitItemError, isKitItemBuiltIn, KitItem, KitShop } from '.';
import { saveKitItemsAction } from './actions';

// Matches label styles
const LEGEND_CLASS =
  'font-sans font-medium uppercase text-xs text-medium tracking-wider mb-1';

const getMonth = () => new Date()
  .toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

const createItem = (): KitItem => ({
  id: `item-${Date.now().toString(36)}`,
  name: '',
  label: '',
  role: '',
  note: '',
  spec: [],
  shops: [{ name: '', price: '', url: '' }],
  checked: getMonth(),
  shootDay: false,
  hidden: false,
  place: 'list',
});

const replaceAt = <T, >(items: T[], index: number, item: T) =>
  items.map((current, i) => i === index ? item : current);

const removeAt = <T, >(items: T[], index: number) =>
  items.filter((_, i) => i !== index);

export default function AdminKitForm({
  initialItems,
}: {
  initialItems: KitItem[]
}) {
  const [items, setItems] = useState(initialItems);
  const [savedItems, setSavedItems] = useState(initialItems);
  const [openId, setOpenId] = useState<string>();
  const [showErrors, setShowErrors] = useState(false);
  const [isSaving, startSaving] = useTransition();

  const hasChanges = JSON.stringify(items) !== JSON.stringify(savedItems);

  useEffect(() => {
    if (!hasChanges) { return; }
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasChanges]);

  const update = (index: number, changes: Partial<KitItem>) =>
    setItems(items => replaceAt(items, index, { ...items[index], ...changes }));

  // Editing a price or link counts as checking it
  const updateShops = (index: number, shops: KitShop[]) =>
    update(index, { shops, checked: getMonth() });

  const move = (index: number, offset: number) =>
    setItems(items => {
      const moved = removeAt(items, index);
      moved.splice(index + offset, 0, items[index]);
      return moved;
    });

  const add = () => {
    const item = createItem();
    setItems(items => [...items, item]);
    setOpenId(item.id);
  };

  const save = () => {
    const invalid = items.find(getKitItemError);
    if (invalid) {
      setShowErrors(true);
      setOpenId(invalid.id);
      toastWarning(`Not saved: check ${invalid.name || 'the new item'}`);
      return;
    }
    startSaving(async () => {
      try {
        const saved = await saveKitItemsAction(items);
        setItems(saved);
        setSavedItems(saved);
        setShowErrors(false);
        toastSuccess('Kit saved');
      } catch {
        toastWarning('Couldn’t save. Your changes are still here, try again');
      }
    });
  };

  const renderItem = (item: KitItem, index: number) => {
    const { id, name, spec, shops, place } = item;
    const isOpen = id === openId;
    const error = showErrors ? getKitItemError(item) : undefined;
    return <li key={id} className="py-1">
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setOpenId(isOpen ? undefined : id)}
          className="link grow min-w-0 flex items-center gap-3 py-2 text-left"
        >
          <FiChevronDown className={clsx(
            'shrink-0 transition-transform',
            !isOpen && '-rotate-90',
          )} />
          <span className={clsx(
            'grow truncate',
            item.hidden && 'text-dim line-through',
          )}>
            {name || 'New item'}
          </span>
          <span className="text-dim shrink-0">
            {shops[0]?.price}
          </span>
        </button>
        <LoaderButton
          aria-label={`Move ${name} up`}
          icon={<FiArrowUp />}
          disabled={index === 0 || isSaving}
          onClick={() => move(index, -1)}
        />
        <LoaderButton
          aria-label={`Move ${name} down`}
          icon={<FiArrowDown />}
          disabled={index === items.length - 1 || isSaving}
          onClick={() => move(index, 1)}
        />
      </div>
      {isOpen &&
        <div className="space-y-5 pt-2 pb-6 sm:pl-7">
          {error && <p role="alert" className="text-error">{error}</p>}
          <FieldsetWithStatus
            id={`${id}-name`}
            label="Name"
            value={name}
            onChange={name => update(index, { name })}
            required
          />
          <FieldsetWithStatus
            id={`${id}-role`}
            label="What it’s for"
            value={item.role}
            onChange={role => update(index, { role })}
          />
          {place !== 'list' && <>
            <FieldsetWithStatus
              id={`${id}-label`}
              label="Short name"
              note="for small screens"
              value={item.label}
              onChange={label => update(index, { label })}
            />
            <FieldsetWithStatus
              id={`${id}-note`}
              label="Note"
              type="textarea"
              value={item.note}
              onChange={note => update(index, { note })}
              spellCheck
            />
            <fieldset className="space-y-2">
              <legend className={LEGEND_CLASS}>Specs</legend>
              {spec.map(([label, detail], i) =>
                <div key={i} className="flex gap-2">
                  <input
                    type="text"
                    aria-label="Spec name"
                    placeholder="Weight"
                    className="w-1/3 min-w-0"
                    value={label}
                    onChange={e => update(index, {
                      spec: replaceAt(spec, i, [e.target.value, detail]),
                    })}
                  />
                  <input
                    type="text"
                    aria-label="Spec detail"
                    placeholder="403 g"
                    className="grow min-w-0"
                    value={detail}
                    onChange={e => update(index, {
                      spec: replaceAt(spec, i, [label, e.target.value]),
                    })}
                  />
                  <LoaderButton
                    aria-label={`Remove spec ${label}`}
                    icon={<FiX />}
                    onClick={() => update(index, { spec: removeAt(spec, i) })}
                  />
                </div>)}
              <LoaderButton
                icon={<FiPlus />}
                hideText="never"
                onClick={() => update(index, { spec: [...spec, ['', '']] })}
              >
                Add spec
              </LoaderButton>
            </fieldset>
          </>}
          <fieldset className="space-y-3">
            <legend className={LEGEND_CLASS}>Shops</legend>
            {shops.map((shop, i) => {
              const set = (changes: Partial<KitShop>) =>
                updateShops(
                  index,
                  replaceAt(shops, i, { ...shop, ...changes }),
                );
              return <div key={i} className="flex flex-wrap gap-2">
                <input
                  type="text"
                  aria-label="Shop name"
                  placeholder="Wex"
                  className="w-1/3 grow min-w-0"
                  value={shop.name}
                  onChange={e => set({ name: e.target.value })}
                />
                <input
                  type="text"
                  aria-label="Price"
                  placeholder="£749"
                  className="w-1/4 grow min-w-0"
                  value={shop.price}
                  onChange={e => set({ price: e.target.value })}
                />
                <LoaderButton
                  aria-label={`Remove shop ${shop.name}`}
                  icon={<FiX />}
                  onClick={() => updateShops(index, removeAt(shops, i))}
                />
                <input
                  aria-label="Link"
                  type="text"
                  inputMode="url"
                  placeholder="https://"
                  className="w-full"
                  value={shop.url}
                  onChange={e => set({ url: e.target.value })}
                />
              </div>;
            })}
            <LoaderButton
              icon={<FiPlus />}
              hideText="never"
              onClick={() => updateShops(
                index,
                [...shops, { name: '', price: '', url: '' }],
              )}
            >
              Add shop
            </LoaderButton>
          </fieldset>
          <FieldsetWithStatus
            id={`${id}-checked`}
            label="Prices checked"
            value={item.checked}
            onChange={checked => update(index, { checked })}
          />
          {place === 'desk' &&
            <FieldsetWithStatus
              id={`${id}-shoot-day`}
              label="Show on Shoot day"
              type="checkbox"
              value={`${item.shootDay}`}
              onChange={value => update(index, { shootDay: value === 'true' })}
            />}
          <FieldsetWithStatus
            id={`${id}-hidden`}
            label="Hide from the page"
            type="checkbox"
            value={`${item.hidden}`}
            onChange={value => update(index, { hidden: value === 'true' })}
          />
          {!isKitItemBuiltIn(id) &&
            <LoaderButton
              icon={<FiTrash2 />}
              hideText="never"
              confirmText={`Remove ${name || 'this item'}?`}
              onClick={() => setItems(items => removeAt(items, index))}
            >
              Remove item
            </LoaderButton>}
        </div>}
    </li>;
  };

  return (
    <div className="space-y-6">
      <p className="text-dim">
        New items appear in the full list. To sit on the 3D desk,
        an item also needs a shape added in code.
      </p>
      <ul className="divide-y divide-gray-200 dark:divide-gray-800">
        {items.map(renderItem)}
      </ul>
      <LoaderButton
        icon={<FiPlus />}
        hideText="never"
        onClick={add}
        disabled={isSaving}
      >
        Add item
      </LoaderButton>
      <div className={clsx(
        'sticky bottom-0 flex items-center gap-3 py-3',
        'bg-white dark:bg-black',
        'border-t border-gray-200 dark:border-gray-800',
      )}>
        <LoaderButton
          primary
          onClick={save}
          isLoading={isSaving}
          disabled={!hasChanges}
        >
          {isSaving ? 'Saving' : 'Save'}
        </LoaderButton>
        <a className="button" href={PATH_KIT} target="_blank">
          View page
        </a>
        {hasChanges && !isSaving &&
          <span className="text-dim">Unsaved changes</span>}
      </div>
    </div>
  );
}
