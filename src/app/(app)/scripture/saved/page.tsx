import { SavedPage } from '@/components/scripture/pages';
import { RequireAuth } from '@/components/ui';

export default function Page() {
  return (
    <RequireAuth>
      <SavedPage />
    </RequireAuth>
  );
}
