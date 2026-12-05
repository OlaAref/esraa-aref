import type { Locale } from '@/types';

export const now = () => new Date();

const tag = (l: Locale) => (l === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB');

export function formatDate(iso: string, locale: Locale, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }) {
  return new Intl.DateTimeFormat(tag(locale), { timeZone: 'Africa/Cairo', ...opts }).format(new Date(iso));
}

export function formatDateTime(iso: string, locale: Locale) {
  return formatDate(iso, locale, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false });
}

export function formatTime(d: Date, locale: Locale) {
  return new Intl.DateTimeFormat(tag(locale), { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
}

export function relativeTime(iso: string, locale: Locale) {
  const diff = (new Date(iso).getTime() - now().getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(tag(locale), { numeric: 'auto' });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(Math.round(diff), 'second');
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  if (abs < 86400 * 7) return rtf.format(Math.round(diff / 86400), 'day');
  return formatDate(iso, locale);
}

export function daysUntil(iso: string) {
  return Math.ceil((new Date(iso).getTime() - now().getTime()) / 86400000);
}

export function formatClock(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function formatBytes(bytes: number, locale: Locale) {
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} ${locale === 'ar' ? 'ميجابايت' : 'MB'}`;
  return `${Math.round(bytes / 1024)} ${locale === 'ar' ? 'كيلوبايت' : 'KB'}`;
}
