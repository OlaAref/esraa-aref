import { Outlet } from 'react-router-dom';
import { LanguageSwitch } from '@/components/common/LanguageSwitch';
import { LogoMark, Wordmark } from '@/components/common/Logo';
import { useI18n } from '@/i18n';
import { course } from '@/lib/course';

export function AuthLayout() {
  const { t, l } = useI18n();
  return (
    <div className="flex min-h-screen flex-wrap bg-background">
      <aside className="relative hidden flex-[1_1_520px] flex-col justify-between gap-12 overflow-hidden bg-[#17171A] px-[clamp(32px,5vw,72px)] py-12 text-[#F2F1EE] lg:flex">
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.04) 1px, transparent 1px)', backgroundSize: '48px 48px' }}
        />
        <div className="relative flex items-center gap-2.5">
          <LogoMark className="bg-[#F2F1EE] text-[#17171A]" />
          <Wordmark className="text-[22px]" />
        </div>
        <div className="relative flex max-w-[520px] flex-col gap-7">
          <h2 className="font-serif text-[clamp(36px,3.6vw,52px)] leading-[1.08] tracking-[-0.02em] rtl:leading-[1.45]">{t.auth.tagline}</h2>
          <p className="text-base leading-relaxed text-[#B8B6B0] rtl:leading-loose">{t.auth.pitch}</p>
          <div className="flex max-w-[400px] flex-col gap-3.5 rounded-md border border-[#2E3038] bg-[#1D1E23] p-5">
            <span className="flex justify-between text-xs text-[#A3A19B]"><span className="eyebrow !text-[#A3A19B]">{l(course.programme)}</span><span>60%</span></span>
            <span className="font-serif text-xl leading-snug">{l(course.title)}</span>
            <span className="h-1 overflow-hidden rounded-full bg-[#2E3038]"><span className="block h-full w-[60%] bg-[#7FC4B4]" /></span>
          </div>
        </div>
        <span className="relative text-xs text-[#8F8D87]">{t.auth.secureNote}</span>
      </aside>
      <main className="relative flex flex-[1_1_480px] items-center justify-center px-6 pb-12 pt-20">
        <div className="absolute end-6 top-6 flex items-center gap-3">
          <span className="flex items-center gap-2 lg:hidden"><LogoMark /><Wordmark /></span>
          <LanguageSwitch />
        </div>
        <div className="w-full max-w-[400px]">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
