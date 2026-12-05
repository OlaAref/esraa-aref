import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';

export type VideoSource = { kind: 'file'; src: string } | { kind: 'youtube'; id: string } | { kind: 'vimeo'; id: string };

/** Direct files play in a <video> element (progress tracked); YouTube / Vimeo links are embedded. */
export function parseVideo(url: string): VideoSource {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'youtu.be') return { kind: 'youtube', id: u.pathname.slice(1) };
    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      const id = u.searchParams.get('v') ?? u.pathname.split('/').filter(Boolean).pop() ?? '';
      return { kind: 'youtube', id };
    }
    if (host.endsWith('vimeo.com')) return { kind: 'vimeo', id: u.pathname.split('/').filter(Boolean).pop() ?? '' };
  } catch {
    /* fall through */
  }
  return { kind: 'file', src: url };
}

export const watchedPercent = (seconds: number, duration: number) => (duration ? Math.min(100, Math.round((seconds / duration) * 100)) : 0);

export function VideoPlayer({ url, initial, duration, onProgress, onDuration }: {
  url: string;
  initial: number;
  duration: number;
  /** Called with the playback position: every ~10 s while playing, on pause, seek end and finish. */
  onProgress: (seconds: number) => void;
  onDuration?: (seconds: number) => void;
}) {
  const { t } = useI18n();
  const source = parseVideo(url);
  const video = useRef<HTMLVideoElement>(null);
  const lastReport = useRef(0);
  const report = useRef(onProgress);
  report.current = onProgress;
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [url]);

  if (source.kind !== 'file') {
    const start = Math.floor(initial);
    const src =
      source.kind === 'youtube'
        ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(source.id)}?rel=0${start ? `&start=${start}` : ''}`
        : `https://player.vimeo.com/video/${encodeURIComponent(source.id)}${start ? `#t=${start}s` : ''}`;
    const done = duration > 0 && initial >= duration;
    return (
      <div className="flex flex-col gap-3">
        <div className="aspect-video overflow-hidden rounded-md bg-[#101114]">
          <iframe src={src} title={t.lesson.lecture} className="size-full" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[13px] text-muted-foreground">{t.lesson.embedNote}</span>
          <Button variant={done ? 'secondary' : 'default'} size="sm" disabled={done} onClick={() => report.current(Math.max(duration, 1))}>
            <CheckCircle2 />
            {done ? t.lesson.watchedDone : t.lesson.markWatched}
          </Button>
        </div>
      </div>
    );
  }

  if (failed) {
    return (
      <div className="flex aspect-video flex-col items-center justify-center gap-3 rounded-md bg-[#101114] px-6 text-center text-[#F2F1EE]">
        <span className="text-sm">{t.lesson.videoError}</span>
        <Button variant="secondary" size="sm" asChild>
          <a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink />{t.lesson.openVideo}</a>
        </Button>
      </div>
    );
  }

  const emit = () => {
    const v = video.current;
    if (!v) return;
    lastReport.current = v.currentTime;
    report.current(Math.floor(v.currentTime));
  };

  return (
    <video
      ref={video}
      src={source.src}
      controls
      preload="metadata"
      playsInline
      className="aspect-video w-full rounded-md bg-[#101114]"
      onLoadedMetadata={(e) => {
        const v = e.currentTarget;
        if (Number.isFinite(v.duration)) onDuration?.(Math.floor(v.duration));
        if (initial > 0 && initial < v.duration - 5) v.currentTime = initial;
      }}
      onTimeUpdate={(e) => {
        if (Math.abs(e.currentTarget.currentTime - lastReport.current) >= 10) emit();
      }}
      onPause={emit}
      onSeeked={emit}
      onEnded={emit}
      onError={() => setFailed(true)}
    />
  );
}
