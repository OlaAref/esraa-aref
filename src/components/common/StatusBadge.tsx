import { Badge } from '@/components/ui/badge';
import { useI18n } from '@/i18n';
import type { LessonStatus } from '@/types';

const tone = { completed: 'success', in_progress: 'warning', not_started: 'neutral' } as const;

export function LessonStatusBadge({ status }: { status: LessonStatus }) {
  const { t } = useI18n();
  return <Badge tone={tone[status]} dot>{t.status[status]}</Badge>;
}
