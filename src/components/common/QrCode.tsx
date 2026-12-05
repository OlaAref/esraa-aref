import {QRCodeSVG} from 'qrcode.react';
import {cn} from '@/lib/utils';

/**
 * A scannable QR code. Always dark-on-white with a quiet zone, whatever the
 * theme, so phone cameras read it reliably. Pass `href` to make the code
 * itself a link, for people who can't scan it.
 */
export function QrCode({value, size = 168, label, href, className}: {
  value: string;
  size?: number;
  label: string;
  href?: string;
  className?: string
}) {
  const code = <QRCodeSVG value={value} size={size} level="L" marginSize={0} bgColor="#FFFFFF" fgColor="#111113"
                          role="img" aria-label={label}/>;
  const box = cn('inline-flex rounded-md border bg-white p-2.5', className);
  if (!href) return <div className={box}>{code}</div>;
  return (
      <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          title={label}
          className={cn(box, 'transition-shadow hover:shadow-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary')}
      >
        {code}
      </a>
  );
}
