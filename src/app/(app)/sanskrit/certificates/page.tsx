import { CertificatesPage } from '@/components/sanskrit/pages';
import { RequireAuth } from '@/components/ui';

export default function Page() {
  return (
    <RequireAuth>
      <CertificatesPage />
    </RequireAuth>
  );
}
