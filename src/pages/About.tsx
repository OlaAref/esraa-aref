import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {useI18n} from '@/i18n';
import {useAuth} from '@/providers/auth';

const contactEmail = import.meta.env.VITE_CONTACT_EMAIL?.trim() || 'esraa30969112@edu.tanta.edu.eg';

function Heading({children}: { children: React.ReactNode }) {
    return <h2 className="font-serif text-[28px] font-normal leading-tight rtl:leading-snug">{children}</h2>;
}

/** Researcher profile shown to students and instructors. */
export default function About() {
    const {t} = useI18n();
    const {role} = useAuth();
    const a = t.about;

    return (
        <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-7 px-5 pb-16 pt-10 sm:px-10">
            {/* Hero */}
            <section
                className="relative flex flex-wrap items-center gap-x-9 gap-y-7 overflow-hidden rounded-xl bg-[linear-gradient(135deg,#0A1048_0%,#1B1A6B_55%,#3A1F6E_100%)] p-6 text-[#F2F1EE] sm:p-11">
                <div aria-hidden className="absolute inset-0 overflow-hidden">
                    <div
                        className="ea-anim absolute -start-[10%] -top-[40%] aspect-square w-[55%] rounded-full bg-[radial-gradient(circle,rgba(214,90,160,.45),transparent_65%)]"
                        style={{animation: 'ea-drift 18s ease-in-out infinite'}}/>
                    <div
                        className="ea-anim absolute -bottom-1/2 -end-[15%] aspect-square w-[60%] rounded-full bg-[radial-gradient(circle,rgba(70,140,255,.4),transparent_65%)]"
                        style={{animation: 'ea-drift 22s ease-in-out infinite reverse'}}/>
                </div>
                <div aria-hidden
                     className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.04)_1px,transparent_1px)] bg-[size:48px_48px]"/>
                <img
                    src="/esraa-profile.jpg"
                    alt={a.photoAlt}
                    width={168}
                    height={168}
                    className="relative size-[168px] flex-none rounded-[20px] border border-white/30 object-cover object-top shadow-raised"
                />
                <div className="relative flex min-w-[260px] flex-[1_1_320px] flex-col gap-3">
                    <span
                        className="font-mono text-xs tracking-[.08em] text-white/65 rtl:font-sans rtl:tracking-normal">{a.eyebrow}</span>
                    <h1 className="font-serif text-[clamp(32px,4vw,48px)] font-normal leading-[1.15] tracking-[-0.015em] rtl:leading-[1.4]">{a.hello}</h1>
                    <p className="text-[15px] leading-relaxed text-white/80 rtl:leading-loose">
                        {a.role}
                        <br/>
                        {a.faculty}
                    </p>
                </div>
            </section>

            {/* Story + at a glance */}
            <div className="flex flex-wrap items-start gap-5">
                <section className="panel flex flex-[2_1_420px] flex-col gap-4 p-7">
                    <Heading>{a.storyTitle}</Heading>
                    {a.story.map((p) => (
                        <p key={p} className="text-base leading-[1.7] text-foreground/90 rtl:leading-loose">{p}</p>
                    ))}
                </section>
                <aside className="panel flex flex-[1_1_260px] flex-col px-6 pb-2.5 pt-[22px]">
                    <span className="pb-3 text-[13px] font-semibold">{a.glanceTitle}</span>
                    {a.glance.map((g) => (
                        <div key={g.label} className="flex flex-col gap-0.5 border-t border-border/70 py-3">
                            <span className="text-xs text-subtle-foreground">{g.label}</span>
                            <span className="text-sm">{g.value}</span>
                        </div>
                    ))}
                </aside>
            </div>

            {/* Research */}
            <section className="panel flex flex-col gap-3 border-s-4 border-s-primary p-7">
                <span
                    className="font-mono text-xs tracking-[.08em] text-subtle-foreground rtl:font-sans rtl:tracking-normal">{a.thesisLabel}</span>
                <h2 className="font-serif text-2xl font-normal leading-snug rtl:leading-relaxed">{a.thesis}</h2>
                <p className="max-w-[760px] text-sm leading-relaxed text-muted-foreground rtl:leading-loose">{a.thesisBody}</p>
            </section>

            {/* What you can do */}
            <section className="flex flex-col gap-3.5">
                <Heading>{a.doTitle}</Heading>
                <div className="flex flex-wrap gap-4">
                    {a.doItems.map((x, i) => (
                        <div key={x.title} className="panel flex flex-[1_1_240px] flex-col gap-2.5 p-[22px]">
                            <span
                                className="flex size-8 items-center justify-center rounded-full bg-primary-soft font-mono text-[13px] text-primary">{i + 1}</span>
                            <span className="font-serif text-xl leading-snug">{x.title}</span>
                            <span
                                className="text-sm leading-relaxed text-muted-foreground rtl:leading-loose">{x.body}</span>
                        </div>
                    ))}
                </div>
            </section>

            {/* Supervisors */}
            <section className="flex flex-col gap-3.5">
                <Heading>{a.supervisedBy}</Heading>
                <div className="flex flex-wrap gap-4">
                    {a.supervisors.map((s) => (
                        <div key={s.name} className="panel flex flex-[1_1_260px] flex-col gap-2 p-5">
                            <span className="font-serif text-[19px] leading-snug">{s.name}</span>
                            <span className="text-[13px] leading-relaxed text-muted-foreground rtl:leading-loose">
                {s.lines.map((line, i) => (
                    <span key={line}>{i > 0 && <br/>}{line}</span>
                ))}
              </span>
                        </div>
                    ))}
                </div>
            </section>

            {/* Contact */}
            <section className="panel flex flex-wrap items-center justify-between gap-5 p-7">
                <div className="flex flex-[1_1_360px] flex-col gap-2">
                    <h2 className="font-serif text-[26px] font-normal leading-tight">{a.helloTitle}</h2>
                    <p className="max-w-[620px] text-sm leading-relaxed text-muted-foreground rtl:leading-loose">{a.helloBody}</p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                    <Button asChild><a
                        href={`mailto:${contactEmail}?subject=${encodeURIComponent(a.mailSubject)}`}>{a.message}</a></Button>
                    <Button variant="secondary" asChild><Link
                        to={role === 'instructor' ? '/teach/lessons' : '/lessons'}>{a.backToLessons}</Link></Button>
                </div>
            </section>
        </div>
    );
}
