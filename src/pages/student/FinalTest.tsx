import {Link} from 'react-router-dom';
import {ArrowRight, Award, Check, Lock} from 'lucide-react';
import {EmptyState} from '@/components/common/EmptyState';
import {PageHeader} from '@/components/common/PageHeader';
import {ErrorState, PageSkeleton} from '@/components/common/States';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {useFinalTest} from '@/hooks/useFinalTest';
import {useI18n} from '@/i18n';
import {cn} from '@/lib/utils';

export default function FinalTest() {
    const {t, l} = useI18n();
    const {data, isLoading, isError, refetch} = useFinalTest();
    if (isLoading) return <PageSkeleton cards={0}/>;
    if (isError || !data) return <div className="page"><ErrorState onRetry={refetch}/></div>;

    const {assessment: a, submission, result, lessons, passedCount, qualified} = data;
    const ordered = [...lessons].sort((x, y) => x.order - y.order);
    const done = !!submission && submission.status !== 'draft';
    const passed = !!result && result.pendingManual === 0 && result.passed;
    const totalPts = a ? a.questions.reduce((s, q) => s + q.points, 0) : 0;

    const state = !qualified ? 'locked' : passed ? 'passed' : 'ready';
    const title = state === 'locked' ? t.finalTest.lockedTitle : state === 'passed' ? t.finalTest.passedTitle : t.finalTest.qualifiedTitle;
    const body =
        state === 'locked'
            ? t.finalTest.lockedBody(lessons.length - passedCount, lessons.length)
            : state === 'passed'
                ? t.finalTest.passedBody(result!.percent)
                : done && result
                    ? t.finalTest.failedBody(result.percent)
                    : t.finalTest.qualifiedBody;

    return (
        <div className="page flex flex-col gap-7">
            <PageHeader bordered title={t.finalTest.title} description={t.finalTest.subtitle}/>
            {!a ? (
                <EmptyState title={t.finalTest.title} body={t.finalTest.unavailable}/>
            ) : (
                <>
                    <section className="panel flex flex-wrap items-center gap-6 p-7">
            <span
                className={cn('flex size-14 shrink-0 items-center justify-center rounded-full', state === 'locked' ? 'bg-surface text-subtle-foreground' : 'bg-primary-soft text-primary')}>
              {state === 'locked' ? <Lock className="size-6" strokeWidth={1.75}/> :
                  <Award className="size-6" strokeWidth={1.75}/>}
            </span>
                        <div className="flex min-w-[260px] flex-1 flex-col gap-1.5">
                            <h2 className="font-serif text-2xl rtl:leading-[1.5]">{title}</h2>
                            <p className="text-sm text-muted-foreground">{body}</p>
                            <p className="text-[13px] text-subtle-foreground">
                                {l(a.title)} · {t.finalTest.meta(a.questions.length, totalPts, a.attempts, a.passPercent)}
                            </p>
                        </div>
                        {state !== 'locked' && (
                            <Button asChild>
                                <Link to={done ? `/assessments/${a.id}/results` : `/assessments/${a.id}/take`}>
                                    {done ? t.finalTest.viewResults : submission ? t.finalTest.continue : t.finalTest.start}
                                    <ArrowRight className="rtl-flip"/>
                                </Link>
                            </Button>
                        )}
                    </section>

                    <section className="flex flex-col gap-3">
                        <h3 className="text-[13px] font-semibold">{t.finalTest.requirements}</h3>
                        <div className="panel overflow-hidden">
                            {ordered.map((x) => (
                                <Link key={x.id} to={`/lessons/${x.id}`}
                                      className="flex items-center gap-4 border-b border-border/70 px-6 py-4 transition-colors last:border-0 hover:bg-surface">
                                    <span
                                        className="w-9 font-serif text-2xl text-faint">{String(x.order).padStart(2, '0')}</span>
                                    <span
                                        className="min-w-0 flex-1 truncate text-[15px] font-medium">{l(x.title)}</span>
                                    {x.passed ? (
                                        <Badge tone="success"><Check className="size-3"/>{t.finalTest.passed}</Badge>
                                    ) : (
                                        <Badge>{t.finalTest.notYet}</Badge>
                                    )}
                                </Link>
                            ))}
                        </div>
                    </section>
                </>
            )}
        </div>
    );
}
