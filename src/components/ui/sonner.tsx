import { Toaster as Sonner } from 'sonner';
import { useI18n } from '@/i18n';
import { useTheme } from '@/providers/theme';

/** App-wide toast notifications, styled to the design system. */
export function Toaster() {
  const { resolved } = useTheme();
  const { dir } = useI18n();
  return (
    <Sonner
      theme={resolved}
      dir={dir}
      position={dir === 'rtl' ? 'bottom-left' : 'bottom-right'}
      toastOptions={{
        classNames: {
          toast: 'group !rounded-md !border-0 !bg-foreground !text-background !shadow-modal !font-sans !text-sm',
          description: '!text-background/70',
          actionButton: '!bg-transparent !text-primary-soft !font-semibold',
          success: '[&_[data-icon]]:!text-[hsl(166_37%_63%)]',
          error: '[&_[data-icon]]:!text-[hsl(8_80%_70%)]',
        },
      }}
    />
  );
}
