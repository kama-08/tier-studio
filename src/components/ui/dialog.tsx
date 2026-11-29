import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from './button';
import { DesktopTitlebarHost } from '@/components/layout/desktop-frame';
import { useTranslation } from '@/app/language';

export function Dialog({
  open,
  onClose,
  title,
  describedBy,
  children,
  className = '',
  dismissible = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  describedBy?: string;
  children: ReactNode;
  className?: string;
  dismissible?: boolean;
}) {
  const t = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !ref.current?.open) {
      ref.current?.showModal();
      const initial =
        ref.current?.querySelector<HTMLElement>('[data-dialog-initial-focus]') ??
        ref.current?.querySelector<HTMLInputElement>('input, textarea');
      initial?.focus();
    }
    if (!open && ref.current?.open) ref.current?.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      aria-describedby={describedBy}
      closedby={dismissible ? undefined : 'none'}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissible) onClose();
      }}
      onClose={(event) => {
        if (open && !dismissible) {
          if (!event.currentTarget.open) event.currentTarget.showModal();
          return;
        }
        onClose();
      }}
      className={`app-dialog ${className}`}
    >
      <DesktopTitlebarHost open={open} />
      <div className="dialog-header">
        <h2 className="dialog-title">{title}</h2>
        {dismissible ? (
          <Button variant="ghost" size="icon" aria-label={t('Close dialog')} onClick={onClose}>
            <X size={18} />
          </Button>
        ) : null}
      </div>
      {children}
    </dialog>
  );
}
