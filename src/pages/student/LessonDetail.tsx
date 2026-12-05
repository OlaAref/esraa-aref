import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {ArrowLeft, ArrowRight, Check, ClipboardCheck, Clock, FileText, Lock, Monitor, Play} from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import {QrCode} from '@/components/common/QrCode';
import { SectionHeading } from '@/components/common/PageHeader';
import { ErrorState, PageSkeleton } from '@/components/common/States';
import { LessonStatusBadge } from '@/components/common/StatusBadge';
import { SlideViewer } from '@/components/lesson/SlideViewer';
import { VideoPlayer, watchedPercent } from '@/components/lesson/VideoPlayer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {toast} from 'sonner';
import {useStartRetake, useUpdateProgress} from '@/hooks/queries';
import {contentDone} from '@/lib/progress';
import { useStudentLessons, type StudentLesson } from '@/hooks/useStudentLessons';
import { useI18n } from '@/i18n';
import { formatBytes, formatClock } from '@/lib/time';
import { cn } from '@/lib/utils';
import { lessonService } from '@/services/lessons';

/**
 * Lesson completion: slides 40%, lecture 40%, assessment 20%. Parts the
 * lesson doesn't have count as done; a lesson with no assessment completes
 * from its content alone.
 */
function computePercent(l: StudentLesson, page: number, pages: number, seconds: number, videoLen: number) {
  const slides = l.presentation ? (pages ? Math.min(1, page / pages) : 0) : 1;
  const video = l.videoUrl ? (videoLen ? Math.min(1, seconds / videoLen) : 0) : 1;
  const assessment = !l.assessment || (l.submission && l.submission.status !== 'draft') ? 1 : 0;
  return Math.round(slides * 40 + video * 40 + assessment * 20);
}

/** QR code that downloads the lesson PDF when scanned (signed link, valid 24 hours). */
function SlidesQr({path, name, sizeBytes}: { path: string; name: string; sizeBytes: number }) {
    const {t, locale} = useI18n();
    const [url, setUrl] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let live = true;
        setUrl(null);
        setFailed(false);
        lessonService.presentationUrl(path, name, 24 * 3600).then(
            (u) => live && setUrl(u),
            () => live && setFailed(true),
        );
        return () => {
            live = false;
        };
    }, [path, name]);

    return (
        <div className="flex flex-col items-center gap-3 text-center">
            {url ? (
                <QrCode value={url} href={url} size={216} label={t.lesson.scanSlides}/>
            ) : failed ? (
                <p className="text-[13px] text-danger">{t.lesson.qrLoadFailed}</p>
            ) : (
                <div className="size-[236px] animate-pulse rounded-md border bg-muted" aria-hidden/>
            )}
            <div className="flex flex-col gap-1">
        <span className="inline-flex items-center justify-center gap-2 text-[13px] font-medium">
          <span
              className="flex h-5 items-center rounded-xs bg-danger-soft px-1.5 text-[9px] font-bold text-danger">PDF</span>
            {t.lesson.scanSlides}
        </span>
                <span
                    className="text-xs text-subtle-foreground">{t.lesson.slidesFile} · {formatBytes(sizeBytes, locale)}</span>
                <span className="text-xs text-subtle-foreground">{t.lesson.scanSlidesHint}</span>
                <span className="text-xs font-medium text-primary">{t.lesson.cantScan}</span>
            </div>
        </div>
    );
}

/** QR code for the optional extra-materials link (e.g. Google Drive) the instructor attached. */
function DriveQr({url}: { url: string }) {
    const {t} = useI18n();
    let host = '';
    try {
        host = new URL(url).hostname;
    } catch {
        /* keep empty */
    }
    return (
        <div className="flex flex-col items-center gap-3 border-t pt-5 text-center first:border-t-0 first:pt-0">
            <QrCode value={url} href={url} size={184} label={t.lesson.scanDrive}/>
            <div className="flex flex-col gap-1">
                <span className="text-[13px] font-medium">{t.lesson.scanDrive}</span>
                <span className="text-xs text-subtle-foreground">{t.lesson.driveTitle}{host && <> · <span
                    dir="ltr">{host}</span></>}</span>
                <span className="text-xs text-subtle-foreground">{t.lesson.scanDriveHint}</span>
                <span className="text-xs font-medium text-primary">{t.lesson.cantScan}</span>
            </div>
        </div>
    );
}

export default function LessonDetail() {
  const { lessonId = '' } = useParams();
  const { t, l, locale, date } = useI18n();
  const { data, isLoading, isError, refetch } = useStudentLessons();
  const updateProgress = useUpdateProgress();
    const retake = useStartRetake();
  const [page, setPage] = useState(1);
  const [seconds, setSeconds] = useState(0);
  const [pages, setPages] = useState(0);
  const [videoLen, setVideoLen] = useState(0);
  const loadedFor = useRef<string | null>(null);

  const lesson = data?.find((x) => x.id === lessonId);

  useEffect(() => {
    if (lesson && loadedFor.current !== lesson.id) {
      loadedFor.current = lesson.id;
      setPage(lesson.progress.slidePage || 1);
      setSeconds(lesson.progress.videoSeconds);
      setPages(lesson.presentation?.pageCount ?? 0);
        // Unknown length (embedded video) that was already marked as watched stays marked.
        setVideoLen(lesson.videoDurationSeconds || (lesson.progress.videoSeconds >= 1 ? lesson.progress.videoSeconds : 0));
      window.scrollTo({ top: 0 });
    }
  }, [lesson]);

  if (isLoading) return <PageSkeleton cards={0} />;
  if (isError) return <div className="page"><ErrorState onRetry={refetch} /></div>;
  if (!lesson) {
    return (
      <div className="page">
        <EmptyState title={t.common.notFoundTitle} body={t.lesson.notFound} action={<Button asChild variant="secondary"><Link to="/lessons">{t.lesson.allLessons}</Link></Button>} />
      </div>
    );
  }

  const persist = (patch: { slidePage?: number; videoSeconds?: number }, len = videoLen) => {
    const p = patch.slidePage ?? page;
    const s = patch.videoSeconds ?? seconds;
    updateProgress.mutate({ lessonId: lesson.id, patch: { ...patch, lastAccessedAt: new Date().toISOString(), percent: Math.max(lesson.progress.percent, computePercent(lesson, p, pages, s, len)) } });
  };

    if (lesson.locked && lesson.blockedBy) {
        const b = lesson.blockedBy;
        return (
            <div className="page">
                <EmptyState
                    icon={<Lock className="size-8 text-faint"/>}
                    title={t.lesson.lockedTitle}
                    body={t.lesson.lockedBody(b.order)}
                    action={<Button asChild><Link to={`/lessons/${b.id}`}>{t.lesson.lockedGo(b.order)}</Link></Button>}
                />
            </div>
        );
    }

  const idx = data!.findIndex((x) => x.id === lesson.id);
  const prev = data![idx - 1];
  const next = data![idx + 1];
  const a = lesson.assessment;
  const totalPts = a?.questions.reduce((s, q) => s + q.points, 0) ?? 0;
  const submitted = lesson.submission && lesson.submission.status !== 'draft';
  const graded = lesson.submission?.status === 'graded';
    const failed = graded && !!lesson.result && !lesson.result.passed;
    const attemptsUsed = lesson.submission?.attempt ?? 1;
    const attemptsLeft = a && a.attempts > 0 ? Math.max(0, a.attempts - attemptsUsed) : null;
    const canRetake = failed && (attemptsLeft === null || attemptsLeft > 0);
    const left = attemptsLeft === null ? t.lesson.unlimitedAttempts : t.lesson.attemptsLeft(attemptsLeft);
  const percent = Math.max(lesson.progress.percent, computePercent(lesson, page, pages, seconds, videoLen));

  const outline = [
    { title: t.lesson.introduction, meta: t.lesson.introMeta, href: '#intro', done: true },
    lesson.presentation && { title: t.lesson.slides, meta: pages ? t.lesson.pageOf(page, pages) : t.lesson.openingPdf, href: '#slides', done: pages > 0 && page >= pages, active: true },
    lesson.videoUrl && { title: t.lesson.lecture, meta: videoLen > 1 ? t.lesson.timeOf(formatClock(seconds), formatClock(videoLen)) : t.lesson.watched(watchedPercent(seconds, videoLen)), href: '#video', done: videoLen > 0 && seconds >= videoLen - 5, active: true },
      a && {
          title: t.lesson.assessment,
          meta: graded ? t.status.graded : submitted ? t.status.submitted : `${t.status.not_started} · ${a.dueAt ? date(a.dueAt, {
              day: 'numeric',
              month: 'short'
          }) : t.assessment.noDueDate}`,
          href: '#assessment',
          done: !!submitted,
          active: false
      },
  ].filter(Boolean) as Array<{ title: string; meta: string; href: string; done: boolean; active?: boolean }>;

  return (
    <div className="page flex flex-col gap-8 !pt-7">
      <Link to="/lessons" className="inline-flex items-center gap-1.5 self-start text-[13px] font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="rtl-flip size-3.5" />
        {t.lesson.allLessons}
      </Link>

      {/* A. Introduction */}
      <section id="intro" className="flex scroll-mt-24 flex-wrap gap-10 border-b pb-8">
        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="eyebrow">{t.common.lessonNofM(lesson.order, data!.length)}</span>
            <LessonStatusBadge status={lesson.status} />
          </div>
          <h1 className="font-serif text-[clamp(36px,4.4vw,52px)] leading-[1.05] tracking-[-0.02em] text-balance rtl:leading-[1.3]">{l(lesson.title)}</h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground text-pretty rtl:leading-loose">{l(lesson.description)}</p>
          <div className="flex flex-wrap gap-6 pt-1 text-[13px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><Clock className="size-[15px]" />{t.lesson.aboutMinutes(lesson.durationMinutes)}</span>
            {lesson.presentation && pages > 0 && <span className="inline-flex items-center gap-1.5"><Monitor className="size-[15px]" />{t.lesson.slidesCount(pages)}</span>}
            {lesson.videoUrl && videoLen > 60 && <span className="inline-flex items-center gap-1.5"><Play className="rtl-flip size-[15px]" />{t.lesson.lectureLength(Math.round(videoLen / 60))}</span>}
            {a && <span className="inline-flex items-center gap-1.5"><ClipboardCheck className="size-[15px]" />{t.lesson.questionCount(a.questions.length)}</span>}
          </div>
        </div>
        <div className="flex flex-[1_1_300px] flex-col gap-3.5">
          <h2 className="text-[13px] font-semibold text-muted-foreground">{t.lesson.objectivesTitle}</h2>
          <ol className="flex flex-col gap-3">
            {lesson.objectives.map((o, i) => (
              <li key={i} className="flex gap-3 text-sm leading-relaxed">
                <span className="mt-0.5 flex size-[22px] shrink-0 items-center justify-center rounded-full border border-input font-mono text-[11px] text-muted-foreground">{i + 1}</span>
                <span>{l(o)}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="flex flex-wrap items-start gap-8">
        <div className="flex min-w-0 flex-[999_1_600px] flex-col gap-12">
          {/* B. Slides */}
          <section id="slides" className="flex scroll-mt-24 flex-col gap-3.5">
            <SectionHeading index="01" aside={lesson.presentation ? <><span dir="ltr">{lesson.presentation.name}</span> · {formatBytes(lesson.presentation.sizeBytes, locale)}</> : undefined}>{t.lesson.slides}</SectionHeading>
            {lesson.presentation ? (
              <SlideViewer
                lesson={lesson}
                page={page}
                onPageCount={setPages}
                onPageChange={(p) => {
                  setPage(p);
                  persist({ slidePage: p });
                }}
              />
            ) : (
              <EmptyState icon={<FileText className="size-8 text-faint" />} title={t.lesson.slides} body={t.lesson.noSlides} className="py-10" />
            )}
          </section>

          {/* C. Video */}
          <section id="video" className="flex scroll-mt-24 flex-col gap-3.5">
            <SectionHeading index="02" aside={lesson.videoUrl ? t.lesson.watched(watchedPercent(seconds, videoLen)) : undefined}>{t.lesson.lecture}</SectionHeading>
            {lesson.videoUrl ? (
              <VideoPlayer
                key={lesson.id}
                url={lesson.videoUrl}
                duration={videoLen}
                initial={lesson.progress.videoSeconds}
                onDuration={(d) => setVideoLen((x) => x || d)}
                onProgress={(s) => {
                  const len = videoLen || s;
                  if (!videoLen) setVideoLen(len);
                  setSeconds(s);
                  persist({ videoSeconds: s }, len);
                }}
              />
            ) : (
              <EmptyState icon={<Play className="size-8 text-faint" />} title={t.lesson.lecture} body={t.lesson.noVideo} className="py-10" />
            )}
          </section>

          {/* D. Assessment */}
          <section id="assessment" className="flex scroll-mt-24 flex-col gap-3.5">
            <SectionHeading index="03">{t.lesson.assessment}</SectionHeading>
            {a ? (
              <div className="panel overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-5 border-b px-6 py-[22px]">
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-serif text-2xl">{l(a.title)}</span>
                      {graded ? <Badge tone="success">{t.status.graded}</Badge> : submitted ? <Badge tone="primary">{t.status.submitted}</Badge> : lesson.submission ? <Badge tone="warning">{t.status.in_progress}</Badge> : <Badge>{t.status.not_started}</Badge>}
                    </div>
                      <span
                          className="text-[13px] text-muted-foreground">{t.lesson.assessmentMeta(a.questions.length, totalPts, a.dueAt ? date(a.dueAt, {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long'
                      }) : null)}</span>
                  </div>
                  {submitted ? (
                      <div className="flex flex-wrap gap-2.5">
                          {canRetake && <Button onClick={() => retake.mutate(a.id, {
                              onSuccess: () => toast.success(t.results.retakeToast),
                              onError: () => toast.error(t.results.retakeError)
                          })} disabled={retake.isPending}>{t.lesson.retake}</Button>}
                          <Button asChild variant="secondary"><Link
                              to={`/assessments/${a.id}/results`}>{t.lesson.viewResults}</Link></Button>
                      </div>
                  ) : (
                    <Button asChild>
                      <Link to={`/assessments/${a.id}/take`}>{lesson.submission ? t.lesson.continue : t.lesson.start}<ArrowRight className="rtl-flip" /></Link>
                    </Button>
                  )}
                </div>
                  {(lesson.passed || submitted || !contentDone(lesson, lesson.progress)) && (
                      <p className="border-b bg-surface px-6 py-3 text-[13px] text-muted-foreground">
                          {lesson.passed ? t.lesson.passedBadge : failed ? t.lesson.failedRetake(a.passPercent, canRetake ? left : t.lesson.noAttemptsLeft) : submitted && !graded ? t.lesson.awaitingReview : t.lesson.contentFirst}
                      </p>
                  )}
                <Table className="min-w-[520px]">
                  <TableHeader>
                    <tr>
                      <TableHead className="w-12">#</TableHead>
                      <TableHead>{t.lesson.question}</TableHead>
                      <TableHead className="w-36">{t.lesson.type}</TableHead>
                      <TableHead className="w-16 text-end">{t.lesson.pts}</TableHead>
                    </tr>
                  </TableHeader>
                  <TableBody>
                    {a.questions.map((q, i) => (
                      <TableRow key={q.id}>
                        <TableCell className="font-mono text-xs text-subtle-foreground">{i + 1}</TableCell>
                        <TableCell className="leading-relaxed">{l(q.prompt)}</TableCell>
                        <TableCell><Badge tone="outline">{t.questionType[q.type]}</Badge></TableCell>
                        <TableCell className="text-end font-mono text-[13px]">{q.points}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <EmptyState icon={<ClipboardCheck className="size-8 text-faint" />} title={t.lesson.assessment} body={t.lesson.noAssessment} className="py-10" />
            )}
          </section>

          {/* E. Navigation */}
          <nav aria-label={t.lesson.lessonNav} className="grid gap-4 pt-2 sm:grid-cols-2">
            {prev ? (
              <Link to={`/lessons/${prev.id}`} className="panel flex flex-col gap-1.5 px-5 py-[18px] transition-shadow hover:shadow-raised">
                <span className="inline-flex items-center gap-1.5 text-xs text-subtle-foreground"><ArrowLeft className="rtl-flip size-3.5" />{t.lesson.previous} · {t.common.lessonN(prev.order)}</span>
                <span className="font-serif text-xl leading-snug">{l(prev.title)}</span>
              </Link>
            ) : <span />}
              {next && next.locked ? (
                  <div aria-disabled="true" title={t.lesson.nextLockedHint}
                       className="panel flex flex-col items-end gap-1.5 px-5 py-[18px] text-end opacity-60">
                      <span className="inline-flex items-center gap-1.5 text-xs text-subtle-foreground"><Lock
                          className="size-3.5"/>{t.lesson.next} · {t.common.lessonN(next.order)}</span>
                      <span className="font-serif text-xl leading-snug">{l(next.title)}</span>
                      <span className="text-xs text-subtle-foreground">{t.lesson.nextLockedHint}</span>
                  </div>
              ) : next && (
              <Link to={`/lessons/${next.id}`} className="panel flex flex-col items-end gap-1.5 px-5 py-[18px] text-end transition-shadow hover:shadow-raised">
                <span className="inline-flex items-center gap-1.5 text-xs text-subtle-foreground">{t.lesson.next} · {t.common.lessonN(next.order)}<ArrowRight className="rtl-flip size-3.5" /></span>
                <span className="font-serif text-xl leading-snug">{l(next.title)}</span>
              </Link>
            )}
          </nav>
          <Link to="/lessons" className="self-center text-[13px] font-medium text-primary hover:underline">{t.lesson.backToLessons}</Link>
        </div>

        {/* Outline rail */}
        <aside aria-label={t.lesson.outline} className="flex flex-[1_1_260px] flex-col gap-4 lg:sticky lg:top-24">
          <div className="panel flex flex-col gap-4 p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-semibold">{t.lesson.inThisLesson}</span>
              <span className="font-mono text-xs text-muted-foreground">{percent}%</span>
            </div>
            <Progress value={percent} />
            <ol className="flex flex-col">
              {outline.map((o, i) => (
                <li key={o.href} className="relative flex gap-3 pb-4 last:pb-0">
                  {i < outline.length - 1 && <span className="absolute start-[10.5px] top-6 h-[calc(100%-24px)] w-px bg-border" aria-hidden />}
                  <span className={cn('relative flex size-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px]', o.done ? 'border-primary bg-primary text-primary-foreground' : o.active ? 'border-primary bg-card' : 'border-input bg-card')}>
                    {o.done && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  <a href={o.href} className="flex flex-col gap-0.5 hover:text-primary">
                    <span className="text-sm font-medium">{o.title}</span>
                    <span className="text-xs text-subtle-foreground">{o.meta}</span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
            {(lesson.presentation || lesson.resourceUrl) && (
                <div className="panel flex flex-col gap-5 p-5">
              <span className="text-sm font-semibold">{t.lesson.resources}</span>
                    {lesson.presentation && <SlidesQr path={lesson.presentation.path} name={lesson.presentation.name}
                                                      sizeBytes={lesson.presentation.sizeBytes}/>}
                    {lesson.resourceUrl && <DriveQr url={lesson.resourceUrl}/>}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
