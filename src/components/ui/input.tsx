import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, invalid, type, ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    aria-invalid={invalid || undefined}
    className={cn(
      'flex h-11 w-full rounded-sm border border-input bg-card px-3 text-sm text-foreground transition-[border-color,box-shadow] placeholder:text-subtle-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/15 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-60',
      invalid && 'border-danger focus-visible:border-danger focus-visible:ring-danger/15',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export { Input };
