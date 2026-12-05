import {useI18n} from '@/i18n';
import {cn} from '@/lib/utils';

/** Credit line shown at the bottom of every screen. */
export function Footer({className}: { className?: string }) {
    const {t} = useI18n();
    return (
        <footer className={cn('px-6 py-5 text-center text-xs text-subtle-foreground', className)}>
            <span dir="auto">{t.common.developedBy}</span>
        </footer>
    );
}
