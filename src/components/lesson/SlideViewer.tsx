import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Download, Maximize, Minimize, Minus, Plus } from 'lucide-react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ErrorState } from '@/components/common/States';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useI18n } from '@/i18n';
import { clamp, cn } from '@/lib/utils';
import { lessonService } from '@/services/lessons';
import type { Lesson } from '@/types';
import { useFullscreen } from './useFullscreen';

GlobalWorkerOptions.workerSrc = workerUrl;

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" className="size-9" aria-label={label} onClick={onClick} disabled={disabled}>{children}</Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** Loads the lesson PDF from private storage through a short-lived signed URL. */
function usePdf(path: string) {
  const url = useQuery({ queryKey: ['pdf-url', path], queryFn: () => lessonService.presentationUrl(path), staleTime: 50 * 60_000 });
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!url.data) return;
    let cancelled = false;
    setError(false);
    const task = getDocument({ url: url.data });
    task.promise.then(
      (d) => !cancelled && setDoc(d),
      () => !cancelled && setError(true),
    );
    return () => {
      cancelled = true;
      void task.destroy();
      setDoc(null);
    };
  }, [url.data]);
  return { doc, error: error || url.isError, retry: () => url.refetch() };
}

/** Renders one PDF page into a canvas sized to its container (sharp on HiDPI screens). */
function PdfPage({ doc, page, zoom, fullscreen, label }: { doc: PDFDocumentProxy; page: number; zoom: number; fullscreen: boolean; label: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const [aspect, setAspect] = useState(9 / 16);

  useEffect(() => {
    const el = wrap.current?.parentElement;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let task: RenderTask | null = null;
    let cancelled = false;
    void doc.getPage(page).then((p) => {
      if (cancelled || !canvas.current || !width) return;
      const base = p.getViewport({ scale: 1 });
      setAspect(base.height / base.width);
      const pad = 48;
      let target = Math.max(200, (width - pad) * (zoom / 100));
      if (fullscreen) target = Math.min(target, ((window.innerHeight - 140) / (base.height / base.width)) * (zoom / 100));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = p.getViewport({ scale: (target / base.width) * dpr });
      const c = canvas.current;
      c.width = Math.floor(viewport.width);
      c.height = Math.floor(viewport.height);
      c.style.width = `${Math.floor(viewport.width / dpr)}px`;
      c.style.height = `${Math.floor(viewport.height / dpr)}px`;
      task = p.render({ canvas: c, viewport });
      task.promise.catch(() => undefined);
    });
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, page, zoom, width, fullscreen]);

  return (
    <div ref={wrap} className="shrink-0">
      <canvas ref={canvas} role="img" aria-label={label} className="block bg-white shadow-[0_1px_2px_rgba(23,23,26,.08),0_10px_30px_rgba(23,23,26,.08)]" style={{ aspectRatio: `1 / ${aspect}` }} />
    </div>
  );
}

/** Presentation viewer for the lesson PDF: paging, zoom, fullscreen, download, keyboard arrows. */
export function SlideViewer({ lesson, page, onPageChange, onPageCount }: { lesson: Lesson; page: number; onPageChange: (p: number) => void; onPageCount?: (n: number) => void }) {
  const { t, l } = useI18n();
  const file = lesson.presentation!;
  const { doc, error, retry } = usePdf(file.path);
  const total = doc?.numPages ?? Math.max(1, file.pageCount);
  const [zoom, setZoom] = useState(100);
  const [draft, setDraft] = useState(String(page));
  const { ref, isFullscreen, fallback, toggle } = useFullscreen<HTMLDivElement>();
  const reportCount = useRef(onPageCount);
  reportCount.current = onPageCount;
  useEffect(() => setDraft(String(page)), [page]);
  useEffect(() => {
    if (doc) reportCount.current?.(doc.numPages);
  }, [doc]);

  const go = (p: number) => onPageChange(clamp(p, 1, total));

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
      const rtl = document.documentElement.dir === 'rtl';
      if (e.key === 'ArrowRight') go(page + (rtl ? -1 : 1));
      if (e.key === 'ArrowLeft') go(page + (rtl ? 1 : -1));
    };
    el.addEventListener('keydown', onKey);
    return () => el.removeEventListener('keydown', onKey);
  });

  async function download() {
    try {
      const href = await lessonService.presentationUrl(file.path, file.name);
      const a = document.createElement('a');
      a.href = href;
      a.rel = 'noopener';
      a.click();
    } catch {
      /* surfaced by the viewer's error state on next load */
    }
  }

  const lo = clamp(page - 3, 1, Math.max(1, total - 6));
  const thumbs = Array.from({ length: Math.min(7, total) }, (_, i) => lo + i);

  if (error) return <ErrorState title={t.lesson.slides} body={t.lesson.pdfError} onRetry={retry} />;

  return (
    <div
      ref={ref}
      tabIndex={-1}
      className={cn('flex flex-col overflow-hidden border bg-card outline-none', isFullscreen ? 'h-full' : 'rounded-md', fallback && 'fixed inset-0 z-50 rounded-none')}
    >
      <div className="flex flex-wrap items-center gap-2 border-b bg-surface px-2.5 py-2">
        <div className="flex items-center gap-1">
          <IconButton label={t.lesson.prevPage} onClick={() => go(page - 1)} disabled={page <= 1}><ChevronLeft className="rtl-flip" /></IconButton>
          <label className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
            <span className="hidden sm:inline">{t.lesson.page}</span>
            <input
              type="number"
              min={1}
              max={total}
              value={draft}
              aria-label={t.lesson.currentPage}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => go(parseInt(draft || '1', 10))}
              onKeyDown={(e) => e.key === 'Enter' && go(parseInt(draft || '1', 10))}
              className="h-8 w-12 rounded-xs border border-input bg-card text-center font-mono text-[13px] text-foreground [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span>{t.common.of('', total).trim()}</span>
          </label>
          <IconButton label={t.lesson.nextPage} onClick={() => go(page + 1)} disabled={page >= total}><ChevronRight className="rtl-flip" /></IconButton>
        </div>
        <span className="hidden min-w-0 flex-1 truncate text-[13px] text-muted-foreground sm:block">{l(lesson.title)}</span>
        <span className="flex-1 sm:hidden" />
        <div className="flex items-center gap-0.5 border-s ps-2">
          <IconButton label={t.lesson.zoomOut} onClick={() => setZoom((z) => Math.max(50, z - 25))} disabled={zoom <= 50}><Minus /></IconButton>
          <button type="button" onClick={() => setZoom(100)} aria-label={t.lesson.resetZoom} className="h-8 min-w-[52px] rounded-xs font-mono text-xs hover:bg-accent">{zoom}%</button>
          <IconButton label={t.lesson.zoomIn} onClick={() => setZoom((z) => Math.min(200, z + 25))} disabled={zoom >= 200}><Plus /></IconButton>
        </div>
        <div className="flex items-center gap-0.5 border-s ps-2">
          <IconButton label={t.lesson.download} onClick={() => void download()}><Download /></IconButton>
          <IconButton label={isFullscreen ? t.lesson.exitFullscreen : t.lesson.fullscreen} onClick={toggle}>{isFullscreen ? <Minimize /> : <Maximize />}</IconButton>
        </div>
      </div>

      <div dir="ltr" className={cn('flex min-h-[240px] flex-1 items-start overflow-auto bg-muted p-6', zoom > 100 ? 'justify-start' : 'justify-center')}>
        {doc ? (
          <PdfPage doc={doc} page={clamp(page, 1, total)} zoom={zoom} fullscreen={isFullscreen || fallback} label={t.lesson.goToPage(page)} />
        ) : (
          <div className="flex w-full flex-col items-center gap-3">
            <Skeleton className="aspect-video w-full max-w-3xl" />
            <span className="text-xs text-muted-foreground">{t.lesson.openingPdf}</span>
          </div>
        )}
      </div>

      <div className="flex gap-2 overflow-x-auto border-t bg-surface p-2.5">
        {thumbs.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => go(n)}
            aria-label={t.lesson.goToPage(n)}
            aria-current={n === page}
            className={cn('flex h-10 min-w-12 shrink-0 items-center justify-center rounded-sm border-[1.5px] bg-card px-3 font-mono text-xs transition-colors', n === page ? 'border-primary text-primary' : 'border-border text-subtle-foreground hover:border-faint')}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
