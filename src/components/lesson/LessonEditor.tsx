import { useEffect, useRef, useState } from 'react';
import { Plus, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogDescription, DialogTitle, SheetContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {QrCode} from '@/components/common/QrCode';
import { Field } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useI18n } from '@/i18n';
import { formatBytes } from '@/lib/time';
import { cn } from '@/lib/utils';
import { lessonService } from '@/services/lessons';
import type { Lesson, Locale, LocalizedText, PresentationFile } from '@/types';

export type LessonDraft = Omit<Lesson, 'id' | 'updatedAt'> & { id?: string };

const empty = (): LocalizedText => ({ en: '', ar: '' });

export function newLessonDraft(order: number): LessonDraft {
  return {
    order,
    title: empty(),
    summary: empty(),
    description: empty(),
    objectives: [empty(), empty()],
    durationMinutes: 45,
    presentation: null,
    videoUrl: null,
    videoDurationSeconds: 0,
    resourceUrl: null,
    published: false,
  };
}

async function countPdfPages(file: File): Promise<number> {
  try {
    const { getDocument, GlobalWorkerOptions } = await import('pdfjs-dist');
    const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    GlobalWorkerOptions.workerSrc = workerUrl;
    const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    const doc = await task.promise;
    const n = doc.numPages;
    void task.destroy();
    return n;
  } catch {
    return 0;
  }
}

/** Reads a direct video file's length from its metadata (0 for embeds or when the host blocks it). */
function probeVideoDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    const done = (n: number) => {
      v.removeAttribute('src');
      resolve(n);
    };
    v.preload = 'metadata';
    v.onloadedmetadata = () => done(Number.isFinite(v.duration) ? Math.floor(v.duration) : 0);
    v.onerror = () => done(0);
    setTimeout(() => done(0), 8000);
    v.src = url;
  });
}

/**
 * Create / edit lesson side panel. Content is bilingual: the "Editing" switch
 * chooses which language's fields are shown. PDFs upload straight to the
 * private `presentations` bucket.
 */
export function LessonEditor({ open, onOpenChange, initial, maxOrder, saving, onSave }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initial: LessonDraft | null;
  maxOrder: number;
  saving: boolean;
  onSave: (d: LessonDraft) => void;
}) {
  const { t, locale } = useI18n();
  const [d, setD] = useState<LessonDraft>(initial ?? newLessonDraft(maxOrder));
  const [lang, setLang] = useState<Locale>(locale);
  const [tried, setTried] = useState(false);
  const [upload, setUpload] = useState<{ name: string } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [probing, setProbing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  /** Files uploaded in this session that haven't been saved yet (removed on cancel). */
  const pending = useRef<string[]>([]);

  useEffect(() => {
    if (open) {
      setD(initial ?? newLessonDraft(maxOrder));
      setLang(locale);
      setTried(false);
      setUpload(null);
      pending.current = [];
    }
  }, [open, initial, maxOrder, locale]);

  const isNew = !d.id;
  const titleMissing = !d.title.en.trim() && !d.title.ar.trim();
  const videoInvalid = !!d.videoUrl && !/^https:\/\/\S+$/.test(d.videoUrl);
  const resourceInvalid = !!d.resourceUrl && !/^https:\/\/\S+$/.test(d.resourceUrl);
  const setText = (k: 'title' | 'summary' | 'description', v: string) => setD((x) => ({ ...x, [k]: { ...x[k], [lang]: v } }));

  async function startUpload(file: File) {
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) return toast.error(t.manage.notPdf);
    if (file.size > 50 * 1024 * 1024) return toast.error(t.manage.pdfHint);
    setUpload({ name: file.name });
    try {
      const [path, pageCount] = await Promise.all([lessonService.uploadPresentation(file), countPdfPages(file)]);
      pending.current.push(path);
      const pres: PresentationFile = { path, name: file.name, sizeBytes: file.size, pageCount };
      setD((x) => ({ ...x, presentation: pres }));
    } catch {
      toast.error(t.manage.uploadFailed);
    } finally {
      setUpload(null);
    }
  }

  function close(o: boolean) {
    if (saving || o) return onOpenChange(o);
    // Discard PDFs uploaded for a lesson that was never saved.
    pending.current.forEach((p) => void lessonService.removePresentation(p));
    pending.current = [];
    onOpenChange(false);
  }

  async function save() {
    setTried(true);
    if (titleMissing || videoInvalid || resourceInvalid || upload) return toast.error(t.manage.fixFields);
    let videoDurationSeconds = d.videoUrl === initial?.videoUrl ? d.videoDurationSeconds : 0;
    if (d.videoUrl && !videoDurationSeconds) {
      setProbing(true);
      videoDurationSeconds = await probeVideoDuration(d.videoUrl);
      setProbing(false);
    }
    // The replaced PDF (if any) is removed once the new one is saved.
    const old = initial?.presentation?.path;
    if (old && old !== d.presentation?.path) void lessonService.removePresentation(old);
    pending.current = [];
    const fill = (x: LocalizedText) => ({ en: x.en.trim() || x.ar.trim(), ar: x.ar.trim() || x.en.trim() });
    onSave({
      ...d,
      title: fill(d.title),
      summary: fill(d.summary.en || d.summary.ar ? d.summary : d.description),
      description: fill(d.description),
      objectives: d.objectives.filter((o) => o.en.trim() || o.ar.trim()).map(fill),
      videoDurationSeconds: d.videoUrl ? videoDurationSeconds : 0,
      resourceUrl: d.resourceUrl?.trim() || null,
    });
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <SheetContent aria-describedby={undefined}>
        <div className="flex items-center justify-between gap-3 border-b px-6 py-[18px]">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-subtle-foreground">{isNew ? t.manage.newLesson : t.common.lessonN(d.order)}</span>
            <DialogTitle className="font-serif text-[26px] leading-tight">{isNew ? t.manage.createTitle : t.manage.editLesson}</DialogTitle>
            <DialogDescription className="sr-only">{t.manage.fieldDescription}</DialogDescription>
          </div>
          <DialogClose asChild><Button variant="ghost" size="icon" aria-label={t.common.close}><X /></Button></DialogClose>
        </div>

        <div className="flex flex-1 flex-col gap-[22px] overflow-y-auto p-6">
          <div className="flex items-center justify-between gap-3 rounded-md bg-background px-3.5 py-2.5">
            <span className="text-[13px] text-muted-foreground">{t.settings.language}</span>
            <Tabs value={lang} onValueChange={(v) => setLang(v as Locale)}>
              <TabsList>
                <TabsTrigger value="en" lang="en">English</TabsTrigger>
                <TabsTrigger value="ar" lang="ar">العربية</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <Field label={t.manage.fieldTitle} htmlFor="le-title" required error={tried && titleMissing && t.manage.titleError}>
            <Input id="le-title" dir={lang === 'ar' ? 'rtl' : 'ltr'} value={d.title[lang]} onChange={(e) => setText('title', e.target.value)} placeholder={lang === locale ? t.manage.titlePlaceholder : ''} invalid={tried && titleMissing} />
          </Field>
          <Field label={t.manage.fieldDescription} htmlFor="le-desc">
            <Textarea id="le-desc" rows={3} dir={lang === 'ar' ? 'rtl' : 'ltr'} value={d.description[lang]} onChange={(e) => setText('description', e.target.value)} placeholder={t.manage.descriptionPlaceholder} />
          </Field>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium">{t.manage.objectives}</span>
            {d.objectives.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-6 font-mono text-xs text-subtle-foreground">{i + 1}.</span>
                <Input
                  dir={lang === 'ar' ? 'rtl' : 'ltr'}
                  aria-label={t.manage.objectiveN(i + 1)}
                  value={o[lang]}
                  onChange={(e) => setD((x) => ({ ...x, objectives: x.objectives.map((y, j) => (j === i ? { ...y, [lang]: e.target.value } : y)) }))}
                  className="h-10"
                />
                <Button variant="ghost" size="icon" aria-label={t.manage.removeObjective(i + 1)} className="text-subtle-foreground hover:bg-danger-soft hover:text-danger" onClick={() => setD((x) => ({ ...x, objectives: x.objectives.filter((_, j) => j !== i) }))}>
                  <X />
                </Button>
              </div>
            ))}
            <Button variant="dashed" size="sm" className="self-start" onClick={() => setD((x) => ({ ...x, objectives: [...x.objectives, empty()] }))}><Plus />{t.manage.addObjective}</Button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Field label={t.manage.lessonOrder} htmlFor="le-order">
              <Input id="le-order" type="number" min={1} max={maxOrder} value={d.order} onChange={(e) => setD((x) => ({ ...x, order: Math.max(1, Math.min(maxOrder, parseInt(e.target.value || '1', 10))) }))} />
            </Field>
            <Field label={t.manage.estDuration} htmlFor="le-dur">
              <div className="flex items-center overflow-hidden rounded-sm border border-input bg-card focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/15">
                <input id="le-dur" type="number" min={5} step={5} value={d.durationMinutes} onChange={(e) => setD((x) => ({ ...x, durationMinutes: parseInt(e.target.value || '0', 10) }))} className="h-[42px] min-w-0 flex-1 bg-transparent px-3 text-sm outline-none" />
                <span className="px-3 text-[13px] text-subtle-foreground">{t.manage.minutes}</span>
              </div>
            </Field>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium">{t.manage.pdf}</span>
            <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void startUpload(f);
              }} />
            {upload ? (
              <div className="flex flex-col gap-2.5 rounded-md border p-4">
                <span className="flex justify-between text-[13px]"><span dir="ltr" className="font-medium">{upload.name}</span><span className="text-muted-foreground">{t.manage.uploading}</span></span>
                <span className="relative h-1 overflow-hidden rounded-full bg-muted"><span className="absolute inset-y-0 w-1/3 animate-pulse rounded-full bg-primary" /></span>
              </div>
            ) : d.presentation ? (
              <div className="flex items-center gap-3 rounded-md border px-3.5 py-3">
                <span className="flex size-8 items-center justify-center rounded-xs bg-danger-soft text-[10px] font-bold text-danger">PDF</span>
                <span className="flex flex-1 flex-col gap-0.5">
                  <span dir="ltr" className="text-[13px] font-medium rtl:text-right">{d.presentation.name}</span>
                  <span className="text-xs text-success">{t.manage.uploaded(formatBytes(d.presentation.sizeBytes, locale))}</span>
                </span>
                <Button variant="ghost" size="icon" aria-label={t.manage.removeFile} className="text-subtle-foreground hover:bg-danger-soft hover:text-danger" onClick={() => {
                  const p = d.presentation?.path;
                  if (p && pending.current.includes(p)) {
                    void lessonService.removePresentation(p);
                    pending.current = pending.current.filter((x) => x !== p);
                  }
                  setD((x) => ({ ...x, presentation: null }));
                }}><X /></Button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const f = e.dataTransfer.files[0];
                  if (f) void startUpload(f);
                }}
                className={cn('flex flex-col items-center gap-2 rounded-md border-[1.5px] border-dashed px-4 py-7 transition-colors', dragOver ? 'border-primary bg-primary-soft/50' : 'border-input bg-surface hover:border-primary hover:bg-primary-soft/30')}
              >
                <Upload className="size-6 text-primary" strokeWidth={1.75} />
                <span className="text-sm font-medium">{t.manage.drop}</span>
                <span className="text-xs text-subtle-foreground">{t.manage.pdfHint}</span>
              </button>
            )}
          </div>

          <Field label={t.manage.videoUrl} htmlFor="le-video" error={tried && videoInvalid && t.manage.videoError}>
            <Input id="le-video" type="url" dir="ltr" value={d.videoUrl ?? ''} onChange={(e) => setD((x) => ({ ...x, videoUrl: e.target.value || null }))} placeholder="https://media.university.edu/…" invalid={tried && videoInvalid} className="rtl:text-right" />
            <span className="text-xs text-subtle-foreground">{t.manage.videoHint}</span>
          </Field>

          <Field label={t.manage.resourceUrl} htmlFor="le-resource"
                 error={tried && resourceInvalid && t.manage.resourceError}>
            <Input id="le-resource" type="url" dir="ltr" value={d.resourceUrl ?? ''}
                   onChange={(e) => setD((x) => ({...x, resourceUrl: e.target.value.trim() || null}))}
                   placeholder="https://drive.google.com/…" invalid={tried && resourceInvalid}
                   className="rtl:text-right"/>
            <span className="text-xs text-subtle-foreground">{t.manage.resourceHint}</span>
            {d.resourceUrl && !resourceInvalid && (
                <div className="flex items-center gap-3 pt-1">
                  <QrCode value={d.resourceUrl} size={88} label={t.manage.resourceQrPreview} className="p-1.5"/>
                  <span className="text-xs text-subtle-foreground">{t.manage.resourceQrPreview}</span>
                </div>
            )}
          </Field>

          <label className="flex items-center justify-between gap-4 rounded-md border p-4">
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-medium">{t.manage.published}</span>
              <span className="text-xs text-subtle-foreground">{d.published ? t.manage.visibleStudents : t.manage.onlyYou}</span>
            </span>
            <Switch checked={d.published} onCheckedChange={(v) => setD((x) => ({ ...x, published: v }))} aria-label={t.manage.published} />
          </label>
        </div>

        <div className="flex justify-end gap-2.5 border-t px-6 py-4">
          <DialogClose asChild><Button variant="secondary" disabled={saving}>{t.common.cancel}</Button></DialogClose>
          <Button onClick={() => void save()} loading={saving || probing} disabled={!!upload}>{isNew ? t.manage.create : t.common.saveChanges}</Button>
        </div>
      </SheetContent>
    </Dialog>
  );
}
