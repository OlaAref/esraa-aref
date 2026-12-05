import { cn } from '@/lib/utils';

const palette = ['bg-[#3346A0]', 'bg-[#1F5E54]', 'bg-[#7A4E0F]', 'bg-[#8E3226]', 'bg-[#55534E]', 'bg-[#2E5A8A]'];

export function Avatar({ initials, seed = 0, size = 32, className }: { initials: string; seed?: number; size?: number; className?: string }) {
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white', palette[seed % palette.length], className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
      aria-hidden
    >
      {initials}
    </span>
  );
}

export const avatarSeed = (id: string) => Array.from(id).reduce((a, c) => a + c.charCodeAt(0), 0);
