import {
  Fragment,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from 'react';
import { Ellipsis, type LucideIcon } from 'lucide-react';
import { buttonStyles } from '@/components/ui/button';
import { useTranslation } from '@/app/language';

export type EditorActionItem = {
  id: string;
  label: string;
  title?: string;
  icon: LucideIcon;
  shortcut?: string;
  keyShortcuts?: string;
  disabled?: boolean;
  onSelect: () => void;
};

export function EditorActionsMenu({ groups }: { groups: EditorActionItem[][] }) {
  const t = useTranslation();
  const [open, setOpen] = useState(false);
  const initialFocus = useRef<'first' | 'last'>('first');
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const label = t('More actions');

  function closeAndFocus() {
    setOpen(false);
    trigger.current?.focus();
  }

  function openMenu(focusTarget: 'first' | 'last' = 'first') {
    initialFocus.current = focusTarget;
    setOpen(true);
  }

  useLayoutEffect(() => {
    if (!open) return;
    const popup = panel.current!;
    const button = trigger.current!;
    function position(event?: Event) {
      if (event?.target === popup) return;
      const anchor = button.getBoundingClientRect();
      const { width, height } = popup.getBoundingClientRect();
      const viewport = document.documentElement;
      const inset = 12;
      const titlebarHeight =
        Number.parseFloat(getComputedStyle(popup).getPropertyValue('--titlebar-height')) || 0;
      const topEdge = inset + titlebarHeight;
      const preferredLeft = anchor.right - width;
      const left = Math.max(inset, Math.min(preferredLeft, viewport.clientWidth - width - inset));
      const bottomEdge = viewport.clientHeight - inset;
      const top =
        anchor.bottom + height + 8 <= bottomEdge ? anchor.bottom + 8 : anchor.top - height - 8;
      popup.style.left = `${left}px`;
      popup.style.top = `${Math.max(topEdge, Math.min(top, bottomEdge - height))}px`;
    }
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    position();
    const enabled = Array.from(
      popup.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)'),
    );
    const focusTarget = initialFocus.current === 'last' ? enabled.at(-1) : enabled[0];
    (focusTarget ?? menu.current)?.focus();
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, { capture: true, passive: true });
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [open]);

  function dismissOnBlur(event: FocusEvent<HTMLElement>) {
    if (!root.current?.contains(event.relatedTarget)) setOpen(false);
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeAndFocus();
      return;
    }
    if (event.key === 'Tab' && event.shiftKey) {
      event.preventDefault();
      closeAndFocus();
      return;
    }
    const items = Array.from(
      panel.current!.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)'),
    );
    if (!items.length) return;
    const index = items.findIndex((item) => item === document.activeElement);
    const last = items.length - 1;
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? last
          : event.key === 'ArrowDown'
            ? index < 0
              ? 0
              : (index + 1) % items.length
            : event.key === 'ArrowUp'
              ? index < 0
                ? last
                : (index - 1 + items.length) % items.length
              : undefined;
    if (next !== undefined) {
      event.preventDefault();
      items[next].focus();
    }
  }

  return (
    <div className="editor-actions-menu" ref={root} data-editor-secondary-action>
      <button
        type="button"
        className={buttonStyles({
          variant: 'secondary',
          size: 'icon',
          className: 'editor-actions-trigger',
        })}
        ref={trigger}
        data-editor-action-anchor
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => {
          if (open) setOpen(false);
          else openMenu('first');
        }}
        onBlur={dismissOnBlur}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.preventDefault();
            event.stopPropagation();
            closeAndFocus();
          } else if (event.key === 'ArrowDown') {
            event.preventDefault();
            openMenu('first');
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            openMenu('last');
          }
        }}
      >
        <Ellipsis size={18} aria-hidden="true" />
      </button>
      {open ? (
        <div className="editor-actions-popover" ref={panel}>
          <div
            id={id}
            ref={menu}
            role="menu"
            aria-label={label}
            tabIndex={-1}
            className="editor-actions-list"
            onKeyDown={navigate}
            onBlur={dismissOnBlur}
          >
            {groups.map((group, groupIndex) => (
              <Fragment key={group.map((item) => item.id).join('-')}>
                {groupIndex > 0 ? <hr className="editor-actions-separator" /> : null}
                {group.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      className="editor-actions-item"
                      tabIndex={-1}
                      title={item.title}
                      aria-keyshortcuts={item.keyShortcuts}
                      disabled={item.disabled}
                      onClick={() => {
                        setOpen(false);
                        trigger.current?.focus();
                        item.onSelect();
                      }}
                    >
                      <Icon size={16} aria-hidden="true" />
                      <span className="editor-actions-item-label">{item.label}</span>
                      {item.shortcut ? (
                        <span className="editor-actions-item-shortcut" aria-hidden="true">
                          {item.shortcut}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </Fragment>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
