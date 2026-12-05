import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { useTheme } from '@/providers/theme';

export function ThemeToggle() {
  const { resolved, toggle } = useTheme();
  const { t } = useI18n();
  return (
    <Button variant="ghost" size="icon" onClick={toggle} aria-label={t.topbar.theme} className="text-muted-foreground">
      {resolved === 'dark' ? <Sun /> : <Moon />}
    </Button>
  );
}
