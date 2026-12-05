import {QRCodeSVG} from 'qrcode.react';
import {cn} from '@/lib/utils';

/**
 * A scannable QR code. Always dark-on-white with a quiet zone, whatever the
 * theme, so phone cameras read it reliably.
 */
export function QrCode({value, size = 168, label, className}: {
    value: string;
    size?: number;
    label: string;
    className?: string
}) {
    return (
        <div className={cn('inline-flex rounded-md border bg-white p-2.5', className)}>
            <QRCodeSVG value={value} size={size} level="L" marginSize={0} bgColor="#FFFFFF" fgColor="#111113" role="img"
                       aria-label={label}/>
        </div>
    );
}
