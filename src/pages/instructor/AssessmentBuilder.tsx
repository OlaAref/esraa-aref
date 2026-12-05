import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState, PageSkeleton } from '@/components/common/States';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useAssessments, useLessons, useSaveAssessment, useSubmissions } from '@/hooks/queries';
import { useI18n } from '@/i18n';
import { isAutoMarked } from '@/lib/scoring';
import { cn, newId } from '@/lib/utils';
import type { Assessment, Locale, LocalizedText, Question, QuestionType } from '@/types';

const TYPES: QuestionType[] = ['multiple_choice', 'true_false', 'short_answer', 'essay'];
const blank = (): LocalizedText => ({ en: '', ar: '' });

function newQuestion(type: QuestionType = 'multiple_choice'): Question {
  return {
    id: newId(),
    type,
    points: type === 'essay' ? 10 : type === 'short_answer' ? 5 : 2,
    prompt: blank(),
    ...(type === 'multiple_choice' ? { options: [blank(), blank(), blank()], correctIndex: 0 } : {}),
    ...(type === 'true_false' ? { correctIndex: 0 } : {}),
    ...(type === 'short_answer' || type === 'essay' ? { guide: blank() } : {}),
    ...(type === 'essay' ? { wordLimit: 300 } : {}),
  };
}

function newAssessment(lessonId: string, order: number): Assessment {
  return {
    id: newId(),
    lessonId,
    isFinal: false,
    title: {en: `Lesson ${order} check`, ar: `اختبار الدرس ${order}`},
    dueAt: new Date(Date.now() + 14 * 86400000).toISOString(),
    attempts: 1,
    passPercent: 60,
    questions: [newQuestion()]
  };
}

function newFinal(): Assessment {
  return {
    id: newId(),
    lessonId: null,
    isFinal: true,
    title: {en: 'Final test', ar: 'الاختبار النهائي'},
    dueAt: null,
    attempts: 2,
    passPercent: 60,
    questions: [newQuestion()]
  };
}

export default function AssessmentBuilder() {
  const { t, l, locale } = useI18n();
  const [params, setParams] = useSearchParams();
  const lessons = useLessons(true);
  const assessments = useAssessments();
  const subs = useSubmissions();
  const save = useSaveAssessment();
  const lessonId = params.get('lesson') ?? lessons.data?.find((x) => x.published)?.id ?? lessons.data?.[0]?.id ?? '';
  const isFinal = params.get('type') === 'final';
  const [draft, setDraft] = useState<Assessment | null>(null);
  const [sel, setSel] = useState(0);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [lang, setLang] = useState<Locale>(locale);

  const source = useMemo(() => assessments.data?.find((a) => (isFinal ? a.isFinal : a.lessonId === lessonId)) ?? null, [assessments.data, lessonId, isFinal]);
  useEffect(() => {
    setDraft(source ? structuredClone(source) : null);
    setSel(0);
  }, [source]);
  useEffect(() => setLang(locale), [locale]);

  if (lessons.isLoading || assessments.isLoading) return <PageSkeleton cards={0} />;
  if (lessons.isError || assessments.isError) return <div className="page"><ErrorState onRetry={() => { lessons.refetch(); assessments.refetch(); }} /></div>;
  const lesson = lessons.data!.find((x) => x.id === lessonId) ?? lessons.data![0];

  const lessonPicker = (
    <Select value={lesson.id} onValueChange={(v) => setParams({ lesson: v })}>
      <SelectTrigger aria-label={t.builder.lesson}><SelectValue /></SelectTrigger>
      <SelectContent>
        {lessons.data!.map((x) => <SelectItem key={x.id} value={x.id}>{String(x.order).padStart(2, '0')} · {l(x.title)}</SelectItem>)}
      </SelectContent>
    </Select>
  );

  const typePicker = (
      <div role="radiogroup" aria-label={t.builder.assessmentType} className="flex flex-wrap gap-1.5">
        {[false, true].map((f) => (
            <button key={String(f)} type="button" role="radio" aria-checked={isFinal === f}
                    onClick={() => setParams(f ? {type: 'final'} : {})}
                    className={cn('h-9 rounded-sm border px-3 text-[13px] font-medium transition-colors', isFinal === f ? 'border-foreground bg-foreground text-background' : 'border-input bg-card hover:border-faint')}>
              {f ? t.builder.typeFinal : t.builder.typeLesson}
            </button>
        ))}
      </div>
  );

  if (!draft && isFinal) {
    return (
        <div className="page flex flex-col gap-6">
          {typePicker}
          <EmptyState title={t.finalTest.title} body={t.builder.noFinal}
                      action={<Button onClick={() => setDraft(newFinal())}><Plus/>{t.builder.createFinal}</Button>}/>
        </div>
    );
  }

  if (!draft) {
    return (
      <div className="page flex flex-col gap-6">
        {typePicker}
        <div className="max-w-sm">{lessonPicker}</div>
        <EmptyState title={l(lesson.title)} body={t.builder.noAssessment} action={<Button onClick={() => setDraft(newAssessment(lesson.id, lesson.order))}><Plus />{t.builder.createFor}</Button>} />
      </div>
    );
  }

  const qs = draft.questions;
  const i = Math.min(sel, qs.length - 1);
  const q = qs[i];
  const totalPts = qs.reduce((a, x) => a + x.points, 0);
  const subCount = subs.data?.filter((s) => s.assessmentId === draft.id).length ?? 0;
  const dirAttr = lang === 'ar' ? 'rtl' : 'ltr';
  const update = (patch: Partial<Question>) => setDraft((d) => d && { ...d, questions: d.questions.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const setLoc = (k: 'prompt' | 'guide', v: string) => update({ [k]: { ...(q[k] ?? blank()), [lang]: v } });

  const changeType = (type: QuestionType) => {
    if (type === q.type) return;
    const fresh = newQuestion(type);
    update({ type, options: fresh.options && (q.options?.length ? q.options : fresh.options), correctIndex: fresh.correctIndex, guide: fresh.guide && (q.guide ?? fresh.guide), wordLimit: fresh.wordLimit });
  };

  const doSave = () => {
    const bad = qs.findIndex((x) => (!x.prompt.en.trim() && !x.prompt.ar.trim()) || (x.type === 'multiple_choice' && (x.options ?? []).filter((o) => o.en.trim() || o.ar.trim()).length < 2));
    if (bad >= 0) {
      setSel(bad);
      setMode('edit');
      return toast.error(t.builder.needsText(bad + 1));
    }
    const fill = (x: LocalizedText) => ({ en: x.en || x.ar, ar: x.ar || x.en });
    const clean: Assessment = { ...draft, questions: qs.map((x) => ({ ...x, prompt: fill(x.prompt), options: x.options?.map(fill), guide: x.guide && fill(x.guide) })) };
    save.mutate(clean, { onSuccess: () => toast.success(t.builder.savedToast(qs.length, totalPts)) });
  };

  const optionText = (o: LocalizedText) => o[lang] || o[lang === 'en' ? 'ar' : 'en'];

  return (
    <div className="page flex flex-col gap-6 !pt-8">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div className="flex flex-col gap-2">
          <span
              className="text-[13px] text-subtle-foreground">{isFinal ? t.finalTest.title : `${t.common.lessonN(lesson.order)} · ${l(lesson.title)}`}</span>
          <h1 className="font-serif text-[40px] leading-[1.1] tracking-[-0.015em] rtl:leading-[1.35]">{l(draft.title)}</h1>
          <span className="text-[13px] text-muted-foreground">{t.builder.meta(qs.length, totalPts, subCount)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Tabs value={mode} onValueChange={(v) => setMode(v as 'edit' | 'preview')}>
            <TabsList aria-label={t.builder.mode}>
              <TabsTrigger value="edit">{t.builder.edit}</TabsTrigger>
              <TabsTrigger value="preview"><Eye />{t.builder.preview}</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button onClick={doSave} loading={save.isPending}>{t.builder.save}</Button>
        </div>
      </header>

      {mode === 'edit' ? (
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex flex-[1_1_300px] flex-col gap-4">
            <div className="panel flex flex-col gap-3.5 p-[18px]">
              <span className="text-[13px] font-semibold">{t.builder.settings}</span>
              <Field label={t.builder.assessmentType}>{typePicker}</Field>
              {isFinal ? <p className="text-[13px] leading-relaxed text-muted-foreground">{t.builder.finalNote}</p> :
                  <Field label={t.builder.lesson}>{lessonPicker}</Field>}
              <Field label={t.builder.title} htmlFor="ab-title">
                <Input id="ab-title" className="h-10" value={l(draft.title)} onChange={(e) => setDraft({ ...draft, title: { ...draft.title, [locale]: e.target.value } })} />
              </Field>
              <div className="grid grid-cols-2 gap-2.5">
                <Field label={t.builder.dueDate} htmlFor="ab-due">
                    <div className="flex flex-col gap-2">
                        <Input id="ab-due" type="date" className="h-10" disabled={!draft.dueAt}
                               value={draft.dueAt ? draft.dueAt.slice(0, 10) : ''}
                               onChange={(e) => e.target.value && setDraft({
                                   ...draft,
                                   dueAt: `${e.target.value}T21:59:00Z`
                               })}/>
                        <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
                            <input type="checkbox" className="size-4 accent-[hsl(var(--primary))]"
                                   checked={!draft.dueAt} onChange={(e) => setDraft({
                                ...draft,
                                dueAt: e.target.checked ? null : new Date(Date.now() + 14 * 86400000).toISOString()
                            })}/>
                            {t.builder.noDueDate}
                        </label>
                    </div>
                </Field>
                  <Field label={t.builder.attempts} htmlFor="ab-attempts">
                      <div className="flex flex-col gap-2">
                          <Input id="ab-attempts" type="number" min={1} step={1} inputMode="numeric"
                                 aria-label={t.builder.attemptsCount} className="h-10" disabled={draft.attempts === 0}
                                 value={draft.attempts === 0 ? '' : draft.attempts}
                                 placeholder={draft.attempts === 0 ? t.builder.unlimited : undefined}
                                 onChange={(e) => setDraft({
                                     ...draft,
                                     attempts: Math.max(1, Math.floor(Number(e.target.value)) || 1)
                                 })}/>
                          <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
                              <input type="checkbox" className="size-4 accent-[hsl(var(--primary))]"
                                     checked={draft.attempts === 0}
                                     onChange={(e) => setDraft({...draft, attempts: e.target.checked ? 0 : 1})}/>
                              {t.builder.unlimited}
                          </label>
                      </div>
                </Field>
              </div>
              <Field label={t.builder.passMark} htmlFor="ab-pass">
                <div className="flex items-center overflow-hidden rounded-sm border border-input bg-card">
                  <input id="ab-pass" type="number" min={0} max={100} value={draft.passPercent} onChange={(e) => setDraft({ ...draft, passPercent: Number(e.target.value) })} className="h-[38px] min-w-0 flex-1 bg-transparent px-3 text-sm outline-none" />
                  <span className="px-3 text-[13px] text-subtle-foreground">%</span>
                </div>
              </Field>
            </div>

            <div className="flex flex-col gap-2">
              <span className="px-0.5 text-[13px] font-semibold">{t.builder.questions}</span>
              {qs.map((x, j) => (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => setSel(j)}
                  aria-current={j === i}
                  className={cn('flex gap-3 rounded-md border-[1.5px] bg-card px-3.5 py-3 text-start transition-colors', j === i ? 'border-primary bg-primary-soft/40' : 'border-border hover:border-faint')}
                >
                  <span className="w-5 pt-0.5 font-mono text-xs text-subtle-foreground">{j + 1}</span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="line-clamp-2 text-[13px] leading-snug">{l(x.prompt) || x.prompt.en || x.prompt.ar || t.builder.untitled}</span>
                    <span className="flex gap-1.5">
                      <Badge tone="outline" className="h-5 text-[11px]">{t.questionType[x.type]}</Badge>
                      <Badge tone="primary" className="h-5 text-[11px]">{t.common.points(x.points)}</Badge>
                    </span>
                  </span>
                </button>
              ))}
              <Button variant="dashed" onClick={() => { setDraft({ ...draft, questions: [...qs, newQuestion()] }); setSel(qs.length); }}>
                <Plus />{t.builder.addQuestion}
              </Button>
            </div>
          </div>

          <section aria-label={t.builder.questionN(i + 1)} className="panel flex min-w-0 flex-[999_1_520px] flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
              <span className="text-sm font-semibold">{t.builder.questionN(i + 1)}</span>
              <span className="flex items-center gap-1">
                <Tabs value={lang} onValueChange={(v) => setLang(v as Locale)}>
                  <TabsList>
                    <TabsTrigger value="en" lang="en" className="h-8 px-2.5">EN</TabsTrigger>
                    <TabsTrigger value="ar" lang="ar" className="h-8 px-2.5">عربي</TabsTrigger>
                  </TabsList>
                </Tabs>
                <Button variant="ghost" size="sm" onClick={() => { const c = { ...structuredClone(q), id: newId() }; const next = [...qs]; next.splice(i + 1, 0, c); setDraft({ ...draft, questions: next }); setSel(i + 1); toast(t.builder.duplicated); }}>{t.builder.duplicate}</Button>
                <Button variant="ghost" size="sm" className="hover:bg-danger-soft hover:text-danger" onClick={() => { if (qs.length === 1) return toast.error(t.builder.atLeastOne); setDraft({ ...draft, questions: qs.filter((_, j) => j !== i) }); setSel(Math.max(0, i - 1)); toast(t.builder.deleted); }}>{t.builder.delete}</Button>
              </span>
            </div>
            <div className="flex flex-col gap-[22px] p-5">
              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-medium">{t.builder.type}</span>
                <div role="radiogroup" aria-label={t.builder.type} className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-2">
                  {TYPES.map((ty) => (
                    <button key={ty} type="button" role="radio" aria-checked={q.type === ty} onClick={() => changeType(ty)} className={cn('flex flex-col items-start gap-1 rounded-md border-[1.5px] p-3 text-start transition-colors', q.type === ty ? 'border-primary bg-primary-soft/40' : 'border-border bg-card hover:border-faint')}>
                      <span className="text-[13px] font-semibold">{t.questionType[ty]}</span>
                      <span className="text-[11px] text-subtle-foreground">{t.questionTypeHint[ty]}</span>
                    </button>
                  ))}
                </div>
              </div>

              <Field label={t.builder.prompt} htmlFor="ab-prompt">
                <Textarea id="ab-prompt" dir={dirAttr} rows={3} value={q.prompt[lang]} onChange={(e) => setLoc('prompt', e.target.value)} placeholder={t.builder.promptPlaceholder} className="font-serif text-lg leading-relaxed" />
              </Field>

              {q.type === 'multiple_choice' && (
                <div className="flex flex-col gap-2">
                  <span className="flex justify-between text-[13px] font-medium">{t.builder.options}<span className="font-normal text-subtle-foreground">{t.builder.selectCorrect}</span></span>
                  {(q.options ?? []).map((o, k) => {
                    const ok = q.correctIndex === k;
                    return (
                      <div key={k} className={cn('flex items-center gap-2.5 rounded-md border-[1.5px] py-1.5 pe-1.5 ps-2.5', ok ? 'border-success bg-success-soft/60' : 'border-border')}>
                        <button type="button" role="radio" aria-checked={ok} aria-label={t.builder.markCorrect(t.optionKeys[k])} onClick={() => update({ correctIndex: k })} className={cn('flex size-[22px] shrink-0 items-center justify-center rounded-full border-2 bg-card', ok ? 'border-success' : 'border-faint')}>
                          {ok && <span className="size-2.5 rounded-full bg-success" />}
                        </button>
                        <span className="text-xs font-semibold text-subtle-foreground ltr:font-mono">{t.optionKeys[k]}</span>
                        <input dir={dirAttr} value={o[lang]} aria-label={t.builder.option(t.optionKeys[k])} onChange={(e) => update({ options: q.options!.map((y, m) => (m === k ? { ...y, [lang]: e.target.value } : y)) })} className="h-9 min-w-0 flex-1 rounded-xs bg-transparent px-2 text-sm outline-none focus:bg-card focus:ring-1 focus:ring-primary/40" />
                        {ok && <span className="pe-1 text-[11px] font-semibold text-success">{t.builder.correct}</span>}
                        <Button variant="ghost" size="icon-sm" aria-label={t.builder.removeOption(t.optionKeys[k])} className="text-subtle-foreground hover:bg-danger-soft hover:text-danger" onClick={() => {
                          if ((q.options ?? []).length <= 2) return toast.error(t.builder.twoOptions);
                          const ci = q.correctIndex ?? 0;
                          update({ options: q.options!.filter((_, m) => m !== k), correctIndex: ci === k ? 0 : ci > k ? ci - 1 : ci });
                        }}><X /></Button>
                      </div>
                    );
                  })}
                  {(q.options ?? []).length < 8 && <Button variant="dashed" size="sm" className="self-start" onClick={() => update({ options: [...(q.options ?? []), blank()] })}><Plus />{t.builder.addOption}</Button>}
                </div>
              )}

              {q.type === 'true_false' && (
                <div className="flex flex-col gap-2">
                  <span className="text-[13px] font-medium">{t.builder.correctAnswer}</span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {[t.trueFalse.true, t.trueFalse.false].map((label, k) => (
                      <button key={k} type="button" role="radio" aria-checked={q.correctIndex === k} onClick={() => update({ correctIndex: k })} className={cn('h-14 rounded-md border-[1.5px] text-[15px] font-medium', q.correctIndex === k ? 'border-success bg-success-soft/60 text-success' : 'border-border bg-card')}>{label}</button>
                    ))}
                  </div>
                </div>
              )}

              {q.type === 'short_answer' && (
                <Field label={t.builder.modelAnswer} htmlFor="ab-guide" hint={t.builder.modelHint}>
                  <Input id="ab-guide" dir={dirAttr} value={q.guide?.[lang] ?? ''} onChange={(e) => setLoc('guide', e.target.value)} placeholder={t.builder.modelPlaceholder} />
                </Field>
              )}
              {q.type === 'essay' && (
                <Field label={t.builder.guidance} htmlFor="ab-guide" hint={t.builder.guidanceHint(q.wordLimit ?? 300)}>
                  <Textarea id="ab-guide" dir={dirAttr} rows={4} value={q.guide?.[lang] ?? ''} onChange={(e) => setLoc('guide', e.target.value)} />
                </Field>
              )}

              <div className="flex items-center justify-between gap-4 border-t border-border/70 pt-[18px]">
                <span className="flex flex-col gap-0.5"><span className="text-[13px] font-medium">{t.builder.points}</span><span className="text-xs text-subtle-foreground">{isAutoMarked(q) ? t.builder.auto : t.builder.manual}</span></span>
                <span dir="ltr" className="flex items-center overflow-hidden rounded-sm border border-input">
                  <button type="button" aria-label={t.builder.fewer} onClick={() => update({ points: Math.max(1, q.points - 1) })} className="size-10 text-lg hover:bg-accent">−</button>
                  <span aria-live="polite" className="w-12 text-center font-mono text-[15px]">{q.points}</span>
                  <button type="button" aria-label={t.builder.more} onClick={() => update({ points: Math.min(50, q.points + 1) })} className="size-10 text-lg hover:bg-accent">+</button>
                </span>
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4">
          <div className="flex items-center gap-2.5 rounded-md bg-primary-soft px-4 py-3 text-[13px] text-primary"><Eye className="size-4" />{t.builder.previewNote}</div>
          {qs.map((x, j) => (
            <div key={x.id} className="panel flex flex-col gap-3.5 p-6">
              <span className="flex items-center gap-2 text-xs text-subtle-foreground"><span className="font-mono">Q{j + 1}</span>·<span>{t.questionType[x.type]}</span>·<span>{t.common.points(x.points)}</span></span>
              <span className="font-serif text-[21px] leading-snug rtl:leading-relaxed">{l(x.prompt) || t.builder.untitled}</span>
              {x.type === 'multiple_choice' && (x.options ?? []).map((o, k) => (
                <span key={k} className="flex min-h-12 items-center gap-3 rounded-md border px-3.5 py-2 text-sm"><span className="flex size-6 items-center justify-center rounded-[5px] border border-input text-[11px] text-muted-foreground">{t.optionKeys[k]}</span>{optionText(o) || t.builder.emptyOption}</span>
              ))}
              {x.type === 'true_false' && [t.trueFalse.true, t.trueFalse.false].map((v) => <span key={v} className="flex min-h-12 items-center rounded-md border px-3.5 text-sm">{v}</span>)}
              {x.type === 'short_answer' && <span className="h-12 rounded-md border border-input bg-surface" />}
              {x.type === 'essay' && <span className="h-40 rounded-md border border-input bg-surface" />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
