import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { homeFor } from '@/components/layout/nav';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { useAuth } from '@/providers/auth';

export default function NotFound() {
  const { t } = useI18n();
  const { role } = useAuth();
  return (
    <div className="page">
      <EmptyState title={t.common.notFoundTitle} body={t.common.notFoundBody} action={<Button asChild><Link to={homeFor(role)}>{t.common.goHome}</Link></Button>} />
    </div>
  );
}
