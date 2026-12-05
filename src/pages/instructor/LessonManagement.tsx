import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronUp, GripVertical, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorState, PageSkeleton } from '@/components/common/States';
import { LessonEditor, type LessonDraft } from '@/components/lesson/LessonEditor';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useAssessments, useDeleteLesson, useLessons, useMoveLesson, usePublishLesson, useSaveLesson } from '@/hooks/queries';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import type { Lesson } from '@/types';

export default function LessonManagement() {
  const { t, l, ago } = useI18n();
  const lessons = useLessons(true);
  const assessments = useAssessments();
  const save = useSaveLesson();
  const remove = useDeleteLesson();
  const move = useMoveLesson();
  const publish = usePublishLesson();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState<LessonDraft | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [toDelete, setToDelete] = useState<Lesson | null>(null);

  useEffect(() => {
    if (params.get('new') === '1') {
      setEditing(null);
      setEditorOpen(true);
      params.delete('new');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  if (lessons.isLoading) return <PageSkeleton cards={0} />;
  if (lessons.isError) return <div className="page"><ErrorState onRetry={lessons.refetch} /></div>;
  const list = lessons.data!;
  const published = list.filter((x) => x.published).length;
  const qCount = (id: string) => assessments.data?.find((a) => a.lessonId === id)?.questions.length ?? 0;

  const openCreate = () => {
    setEditing(null);
    setEditorOpen(true);
  };

  return (
    <div className="page flex flex-col gap-6">
      <PageHeader title={t.manage.title} description={t.manage.summary(list.length, published, list.length - published)} actions={<Button onClick={openCreate}><Plus />{t.manage.create}</Button>} />

      {list.length === 0 ? (
        <EmptyState title={t.manage.emptyTitle} body={t.manage.emptyBody} action={<Button onClick={openCreate}><Plus />{t.manage.create}</Button>} />
      ) : (
        <div className="panel overflow-hidden">
          <Table className="min-w-[900px]">
            <TableHeader>
              <tr className="bg-surface">
                <TableHead className="w-24">{t.manage.order}</TableHead>
                <TableHead>{t.manage.lesson}</TableHead>
                <TableHead className="w-24">{t.manage.duration}</TableHead>
                <TableHead className="w-28">{t.manage.materials}</TableHead>
                <TableHead className="w-24">{t.manage.questions}</TableHead>
                <TableHead className="w-36">{t.manage.status}</TableHead>
                <TableHead className="w-24"><span className="sr-only">{t.manage.actions}</span></TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {list.map((x, i) => (
                <TableRow key={x.id}>
                  <TableCell className="py-3">
                    <span className="flex items-center gap-1">
                      <GripVertical className="size-3.5 text-faint" aria-hidden />
                      <span className="w-6 font-mono text-xs text-muted-foreground">{String(x.order).padStart(2, '0')}</span>
                      <span className="flex flex-col">
                        <button type="button" aria-label={t.manage.moveUp(l(x.title))} disabled={i === 0} onClick={() => move.mutate({ id: x.id, dir: -1 }, { onSuccess: () => toast(t.manage.moved(l(x.title), i)) })} className="flex h-[18px] w-6 items-center justify-center rounded-[3px] text-subtle-foreground hover:bg-accent hover:text-foreground disabled:opacity-30">
                          <ChevronUp className="size-3" strokeWidth={2.5} />
                        </button>
                        <button type="button" aria-label={t.manage.moveDown(l(x.title))} disabled={i === list.length - 1} onClick={() => move.mutate({ id: x.id, dir: 1 }, { onSuccess: () => toast(t.manage.moved(l(x.title), i + 2)) })} className="flex h-[18px] w-6 items-center justify-center rounded-[3px] text-subtle-foreground hover:bg-accent hover:text-foreground disabled:opacity-30">
                          <ChevronDown className="size-3" strokeWidth={2.5} />
                        </button>
                      </span>
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="flex max-w-[420px] flex-col gap-0.5">
                      <span className="font-medium">{l(x.title)}</span>
                      <span className="text-xs text-subtle-foreground">{t.manage.updated(ago(x.updatedAt))}</span>
                    </span>
                  </TableCell>
                  <TableCell className="text-[13px] text-muted-foreground">{t.common.minutes(x.durationMinutes)}</TableCell>
                  <TableCell>
                    <span className="flex gap-1.5">
                      <span title={t.manage.presentation} className={cn('inline-flex h-[22px] items-center rounded-xs px-1.5 text-[10px] font-bold', x.presentation ? 'bg-danger-soft text-danger' : 'bg-accent text-faint')}>PDF</span>
                      <span title={t.manage.video} className={cn('inline-flex h-[22px] items-center rounded-xs px-1.5 text-[10px] font-bold uppercase', x.videoUrl ? 'bg-primary-soft text-primary' : 'bg-accent text-faint')}>{t.manage.video}</span>
                    </span>
                  </TableCell>
                  <TableCell className="font-mono text-[13px] text-muted-foreground">{qCount(x.id) || '—'}</TableCell>
                  <TableCell>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-[13px]">
                      <Switch
                        checked={x.published}
                        aria-label={t.manage.published}
                        onCheckedChange={(v) => publish.mutate({ id: x.id, published: v }, { onSuccess: () => toast(v ? t.manage.nowPublished(l(x.title)) : t.manage.nowDraft(l(x.title))) })}
                      />
                      {x.published ? t.status.published : t.status.draft}
                    </label>
                  </TableCell>
                  <TableCell>
                    <span className="flex justify-end gap-0.5">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="size-9 text-muted-foreground" aria-label={t.manage.editX(l(x.title))} onClick={() => { setEditing({ ...x, objectives: x.objectives.length ? x.objectives : [{ en: '', ar: '' }] }); setEditorOpen(true); }}>
                            <Pencil />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>{t.common.edit}</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="size-9 text-muted-foreground hover:bg-danger-soft hover:text-danger" aria-label={t.manage.deleteX(l(x.title))} onClick={() => setToDelete(x)}>
                            <Trash2 />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>{t.common.delete}</TooltipContent>
                      </Tooltip>
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <LessonEditor
        open={editorOpen}
        onOpenChange={setEditorOpen}
        initial={editing}
        maxOrder={editing ? list.length : list.length + 1}
        saving={save.isPending}
        onSave={(d) =>
          save.mutate(d as Parameters<typeof save.mutate>[0], {
            onSuccess: () => {
              setEditorOpen(false);
              toast.success(d.id ? t.manage.saved : d.published ? t.manage.createdPublished : t.manage.createdDraft);
            },
          })
        }
      />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogTitle>{t.manage.deleteTitle}</AlertDialogTitle>
          <AlertDialogDescription>{toDelete && t.manage.deleteWarning(l(toDelete.title))}</AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!toDelete) return;
                remove.mutate(toDelete.id, {
                  onSuccess: () => toast.success(t.manage.deleted),
                });
              }}
            >
              {t.manage.deleteConfirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
