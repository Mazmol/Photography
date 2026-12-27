'use server';

import { PATH_ADMIN_KIT, PATH_KIT } from '@/app/path';
import { runAuthenticatedAdminServerAction } from '@/auth/server';
import { revalidatePath } from 'next/cache';
import { KitItem, parseKitItems } from '.';
import { upsertKitItems } from './query';

export const saveKitItemsAction = async (items: KitItem[]) =>
  runAuthenticatedAdminServerAction(async () => {
    const saved = parseKitItems(items);
    await upsertKitItems(saved);
    revalidatePath(PATH_KIT);
    revalidatePath(PATH_ADMIN_KIT);
    return saved;
  });
