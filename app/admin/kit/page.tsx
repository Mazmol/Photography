import AdminPage from '@/admin/AdminPage';
import AdminKitForm from '@/kit/AdminKitForm';
import { getKitItems } from '@/kit/query';

export const dynamic = 'force-dynamic';

export default async function AdminKitPage() {
  return (
    <AdminPage title="Kit">
      <AdminKitForm initialItems={await getKitItems()} />
    </AdminPage>
  );
}
