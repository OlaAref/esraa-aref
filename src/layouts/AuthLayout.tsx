import { Outlet } from 'react-router-dom';
import {Footer} from '@/components/common/Footer';
import { LanguageSwitch } from '@/components/common/LanguageSwitch';
import { LogoMark, Wordmark } from '@/components/common/Logo';
import { useI18n } from '@/i18n';
import {cn} from '@/lib/utils';
import type {LocalizedText} from '@/types';

const faculty: LocalizedText = {en: 'Faculty of Education – Tanta University', ar: 'كلية التربية – جامعة طنطا'};

const supervisors: { name: LocalizedText; lines: LocalizedText[] }[] = [
    {
        name: {en: 'Prof. Dr. Saad Mohamed Emam Saeed', ar: 'أ.د/ سعد محمد إمام سعيد'},
        lines: [
            {en: 'Professor of Educational Technology (Emeritus)', ar: 'أستاذ تكنولوجيا التعليم المتفرغ'},
            {
                en: 'Former Director of the E-Learning Center, Tanta University',
                ar: 'مدير مركز التعليم الإلكتروني بالجامعة سابقاً'
            },
            faculty,
        ],
    },
    {
        name: {en: 'Dr. Mohamed Ahmed Kamouna', ar: 'د/ محمد أحمد كمونة'},
        lines: [{en: 'Lecturer of Educational Technology (Emeritus)', ar: 'مدرس تكنولوجيا التعليم المتفرغ'}, faculty],
    },
    {
        name: {en: 'Dr. Yousra El-Sayed Mohamed Amer El-Wakil', ar: 'د/ يسرا السيد محمد عامر الوكيل'},
        lines: [{en: 'Lecturer of Educational Technology', ar: 'مدرس تكنولوجيا التعليم'}, faculty],
    },
];

const balls = [
    {x: 21, y: 52, s: 9, dx: -49, dy: -86, dur: 34, delay: -3, o: 0.66, b: 0},
    {x: 6, y: 13, s: 7, dx: 93, dy: -70, dur: 18, delay: -35, o: 0.44, b: 0},
    {x: 74, y: 17, s: 30, dx: -120, dy: -113, dur: 34, delay: -25, o: 0.27, b: 0},
    {x: 73, y: 19, s: 5, dx: 93, dy: -109, dur: 19, delay: -36, o: 0.39, b: 0},
    {x: 89, y: 25, s: 30, dx: -114, dy: -87, dur: 19, delay: -35, o: 0.57, b: 2},
    {x: 81, y: 28, s: 5, dx: 127, dy: 139, dur: 26, delay: -29, o: 0.51, b: 0},
    {x: 48, y: 40, s: 12, dx: -141, dy: -129, dur: 40, delay: -15, o: 0.29, b: 0},
    {x: 69, y: 65, s: 9, dx: 133, dy: 76, dur: 35, delay: -4, o: 0.3, b: 0},
    {x: 23, y: 45, s: 12, dx: -102, dy: 45, dur: 37, delay: -4, o: 0.59, b: 0},
    {x: 42, y: 45, s: 16, dx: 116, dy: 114, dur: 30, delay: -4, o: 0.63, b: 1},
    {x: 91, y: 87, s: 12, dx: -47, dy: 122, dur: 34, delay: -28, o: 0.38, b: 0},
    {x: 87, y: 46, s: 12, dx: -99, dy: 61, dur: 35, delay: -7, o: 0.47, b: 0},
    {x: 38, y: 18, s: 7, dx: -90, dy: 103, dur: 18, delay: -10, o: 0.45, b: 0},
    {x: 37, y: 19, s: 16, dx: 150, dy: 130, dur: 29, delay: -22, o: 0.56, b: 1},
    {x: 21, y: 12, s: 7, dx: -59, dy: -124, dur: 23, delay: 0, o: 0.47, b: 0},
    {x: 25, y: 35, s: 16, dx: 40, dy: -93, dur: 33, delay: -23, o: 0.52, b: 1},
    {x: 90, y: 67, s: 7, dx: -98, dy: 90, dur: 28, delay: -25, o: 0.3, b: 0},
    {x: 53, y: 9, s: 22, dx: -48, dy: -96, dur: 21, delay: -7, o: 0.4, b: 0},
    {x: 2, y: 74, s: 5, dx: -108, dy: -86, dur: 35, delay: -1, o: 0.28, b: 0},
    {x: 80, y: 50, s: 7, dx: -121, dy: 84, dur: 35, delay: -23, o: 0.46, b: 0},
    {x: 64, y: 61, s: 5, dx: 101, dy: 50, dur: 20, delay: -6, o: 0.59, b: 0},
    {x: 35, y: 63, s: 22, dx: -106, dy: -66, dur: 32, delay: -23, o: 0.32, b: 2},
    {x: 69, y: 40, s: 5, dx: -129, dy: 106, dur: 27, delay: -10, o: 0.41, b: 0},
    {x: 70, y: 71, s: 7, dx: 121, dy: -118, dur: 40, delay: -12, o: 0.61, b: 0},
    {x: 53, y: 31, s: 30, dx: -106, dy: 85, dur: 39, delay: -1, o: 0.7, b: 1},
    {x: 35, y: 26, s: 12, dx: 97, dy: 86, dur: 18, delay: -14, o: 0.3, b: 0},
    {x: 27, y: 45, s: 12, dx: -101, dy: -101, dur: 36, delay: -22, o: 0.61, b: 0},
    {x: 86, y: 17, s: 5, dx: 140, dy: -101, dur: 21, delay: -27, o: 0.61, b: 0},
    {x: 13, y: 94, s: 9, dx: 99, dy: 135, dur: 18, delay: -10, o: 0.33, b: 0},
    {x: 5, y: 21, s: 7, dx: 143, dy: -118, dur: 35, delay: -30, o: 0.55, b: 0},
];

function WaveBackground() {
    return (
        <div aria-hidden className="absolute inset-0 overflow-hidden">
            <div className="ea-anim absolute -start-1/4 top-[20%] aspect-square w-4/5 rounded-full" style={{
                background: 'radial-gradient(circle, rgba(214,90,160,.6), transparent 65%)',
                animation: 'ea-drift 18s ease-in-out infinite'
            }}/>
            <div className="ea-anim absolute -bottom-[15%] -end-[30%] aspect-square w-[85%] rounded-full" style={{
                background: 'radial-gradient(circle, rgba(30,160,210,.55), transparent 65%)',
                animation: 'ea-drift 24s ease-in-out infinite reverse'
            }}/>
            {balls.map((b, i) => (
                <span
                    key={i}
                    className="ea-anim absolute rounded-full"
                    style={{
                        insetInlineStart: `${b.x}%`,
                        top: `${b.y}%`,
                        width: b.s,
                        height: b.s,
                        opacity: b.o,
                        filter: `blur(${b.b}px)`,
                        background: 'radial-gradient(circle at 35% 30%, #fff, rgba(255,255,255,.55) 55%, rgba(255,255,255,.1))',
                        boxShadow: `0 0 ${b.s}px rgba(255,255,255,.25)`,
                        ['--dx' as string]: `${b.dx}px`,
                        ['--dy' as string]: `${b.dy}px`,
                        animation: `ea-float ${b.dur}s ease-in-out ${b.delay}s infinite`,
                    }}
                />
            ))}
        </div>
    );
}

export function AuthLayout() {
    const {t, l, dir} = useI18n();
  return (
      <div className="flex min-h-screen flex-col bg-background lg:flex-row lg:flex-wrap">
        <aside
            className="relative order-2 flex flex-none flex-col justify-between gap-8 overflow-hidden bg-[#0A1048] px-6 py-10 text-[#F2F1EE] lg:order-1 lg:flex-[1_1_520px] lg:gap-12 lg:px-[clamp(32px,5vw,72px)] lg:py-12">
            <WaveBackground/>
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.04) 1px, transparent 1px)', backgroundSize: '48px 48px' }}
        />
            <div className="relative flex h-[60px] items-center gap-3.5">
                <LogoMark
                    className="size-10 rounded-lg bg-[#F2F1EE] text-[#17171A] [&_svg]:size-[22px] lg:size-[46px] lg:rounded-[9px] lg:[&_svg]:size-[25px]"/>
                <Wordmark className="text-[28px] lg:text-[34px]"/>
        </div>
            <div className="relative my-auto flex max-w-[520px] flex-col gap-7">
                <h2 className="font-serif text-xl lg:text-[clamp(24px,2.3vw,32px)] leading-[1.3] tracking-[-0.01em] rtl:leading-[1.7]">{t.auth.tagline}</h2>
                <div className="flex max-w-[520px] flex-col gap-3.5">
                    <span className="eyebrow !text-white/60">{l({en: 'SUPERVISED BY', ar: 'تحت إشراف'})}</span>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {supervisors.map((s, i) => (
                            <div key={i}
                                 className={cn('flex flex-col gap-1.5 rounded-md border border-white/[.18] bg-white/[.08] backdrop-blur-[10px] p-5', i === supervisors.length - 1 && supervisors.length % 2 === 1 && 'sm:col-span-2')}>
                                <span
                                    className="font-serif text-xl leading-snug text-[#F2F1EE] rtl:leading-normal">{l(s.name)}</span>
                                <span className="text-sm leading-relaxed text-white/70 rtl:leading-loose">
                    {s.lines.map((line, j) => <span key={j} className="block">{l(line)}</span>)}
                  </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
      </aside>
          <main
              className="relative order-1 flex flex-none items-start justify-center lg:order-2 lg:flex-[1_1_480px] px-6 pb-28 pt-28 lg:items-center lg:pb-20">
            <div dir="ltr" className="absolute inset-x-6 top-6 flex h-[60px] items-center justify-between gap-4">
                <img src="/tanta-logo.png" alt={l({en: 'Tanta University', ar: 'جامعة طنطا'})} width={180} height={60}
                     className="h-[60px] w-[180px] max-w-[45%] object-contain object-left"/>
                <div dir={dir} className="flex h-[60px] items-center gap-3">
                    <img src="/edu.png" alt="" width={82} height={60} className="h-[60px] w-[82px] object-contain"/>
                    <span className="hidden flex-col items-start gap-0.5 whitespace-nowrap sm:flex">
              <span lang="ar" dir="rtl" className="font-serif text-2xl font-semibold leading-[1.3] text-foreground">كلية التربية</span>
              <span lang="en" dir="ltr" className="font-serif text-base font-semibold leading-tight text-[#1B6B66]">Faculty Of Education</span>
            </span>
                </div>
        </div>
        <div className="w-full max-w-[400px]">
          <Outlet />
        </div>
            <LanguageSwitch className="absolute bottom-6 end-6"/>
      </main>
          <Footer className="order-3 basis-full border-t border-border/70 bg-background"/>
    </div>
  );
}
