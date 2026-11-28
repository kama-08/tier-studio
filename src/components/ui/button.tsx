import type { ButtonHTMLAttributes } from 'react';
import { tv } from 'tailwind-variants';

export const buttonStyles = tv({
  base: 'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-medium transition-[background-color,border-color,color,box-shadow] duration-150 active:bg-muted active:text-ink disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-olive',
  variants: {
    variant: {
      primary:
        'bg-action text-on-action [box-shadow:var(--shadow-action)] hover:bg-action-hover active:bg-action-hover active:text-on-action',
      secondary:
        'border border-line bg-surface text-ink [box-shadow:var(--shadow-button)] hover:border-line-strong hover:bg-muted',
      ghost: 'text-secondary hover:bg-muted hover:text-ink',
      danger: 'border border-transparent text-danger hover:border-danger-line hover:bg-danger-soft',
    },
    size: { default: 'h-11 px-4', sm: 'h-9 px-3 text-xs', icon: 'size-10 p-0' },
  },
  defaultVariants: { variant: 'secondary', size: 'default' },
});

export function Button({
  className,
  variant,
  size,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'default' | 'sm' | 'icon';
}) {
  return <button type={type} className={buttonStyles({ variant, size, className })} {...props} />;
}
