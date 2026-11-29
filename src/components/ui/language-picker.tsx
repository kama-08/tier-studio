import { useLayoutEffect, useRef } from 'react';
import { Check, ChevronDown, Download, Languages } from 'lucide-react';
import { create } from 'zustand';
import { languages } from '@/app/language-catalog';
import { useLanguageStore, useTranslation } from '@/app/language';
import { useIsPhoneViewport } from '@/app/layout';
import { isDesktop } from '@/app/services';
import { Button } from './button';

const dropdownId = 'language-dropdown';
const useLanguageDropdownStore = create<{
  open: boolean;
  trigger: HTMLButtonElement | null;
}>(() => ({ open: false, trigger: null }));

function activeLanguageTrigger() {
  const { trigger } = useLanguageDropdownStore.getState();
  if (trigger?.isConnected && !trigger.closest('[inert]')) return trigger;
  return document.querySelector<HTMLButtonElement>('[data-language-trigger]');
}

export function LanguageButton({ compact = false }: { compact?: boolean }) {
  const t = useTranslation();
  const locale = useLanguageStore((state) => state.locale);
  const open = useLanguageDropdownStore((state) => state.open);
  const current = languages.find((entry) => entry.id === locale) ?? languages[0];
  const label = t('Language: {language}', { language: current.name });

  return (
    <Button
      variant="ghost"
      size={compact ? 'icon' : 'default'}
      className={compact ? 'language-trigger-compact' : 'language-trigger'}
      data-language-trigger=""
      aria-label={label}
      title={label}
      popoverTarget={dropdownId}
      aria-controls={dropdownId}
      aria-expanded={open}
      onClick={(event) => useLanguageDropdownStore.setState({ trigger: event.currentTarget })}
      onKeyDown={(event) => {
        if (event.key !== 'Tab' || event.shiftKey || !open) return;
        const firstOption = document
          .getElementById(dropdownId)
          ?.querySelector<HTMLButtonElement>('button:not(:disabled)');
        if (!firstOption) return;
        event.preventDefault();
        firstOption.focus();
      }}
    >
      <Languages size={17} aria-hidden="true" />
      {compact ? null : (
        <span className="language-trigger-label" lang={current.id}>
          {current.name}
        </span>
      )}
      <ChevronDown size={12} aria-hidden="true" />
    </Button>
  );
}

export function LanguageDropdown({ pathname }: { pathname: string }) {
  const t = useTranslation();
  const { locale, packs, pending, failure, choose } = useLanguageStore();
  const open = useLanguageDropdownStore((state) => state.open);
  const isPhoneViewport = useIsPhoneViewport();
  const ref = useRef<HTMLElement>(null);
  const previousPathname = useRef(pathname);

  function close() {
    ref.current?.hidePopover();
    activeLanguageTrigger()?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    if (!ref.current?.matches(':popover-open')) return;
    useLanguageDropdownStore.setState({ open: false, trigger: null });
    ref.current.hidePopover();
  }, [pathname]);

  useLayoutEffect(() => {
    const dropdown = ref.current;
    if (!open || !dropdown) return;

    const position = (event?: Event) => {
      if (event?.target === dropdown) return;
      const { trigger } = useLanguageDropdownStore.getState();
      if (!trigger?.isConnected) {
        const restoreFocus =
          dropdown.contains(document.activeElement) || document.activeElement === document.body;
        dropdown.hidePopover();
        if (restoreFocus) activeLanguageTrigger()?.focus({ preventScroll: true });
        return;
      }
      const anchor = trigger.getBoundingClientRect();
      const viewport = document.documentElement;
      const inset = 8;
      const gap = 6;
      const titlebar =
        parseFloat(getComputedStyle(dropdown).getPropertyValue('--titlebar-height')) || 0;
      const topEdge = titlebar + inset;
      const bottomEdge = viewport.clientHeight - inset;
      const above = Math.max(0, Math.min(anchor.top - gap, bottomEdge) - topEdge);
      const below = Math.max(0, bottomEdge - Math.max(anchor.bottom + gap, topEdge));
      dropdown.style.maxHeight = `${Math.max(above, below)}px`;
      const { width, height } = dropdown.getBoundingClientRect();
      const placeBelow = height <= below || below >= above;
      const top = placeBelow ? anchor.bottom + gap : anchor.top - gap - height;
      const left = Math.min(anchor.right - width, viewport.clientWidth - width - inset);
      dropdown.style.top = `${Math.max(topEdge, Math.min(top, bottomEdge - height))}px`;
      dropdown.style.left = `${Math.max(inset, left)}px`;
      dropdown.style.visibility = 'visible';
    };

    position();
    const observer = new ResizeObserver(() => position());
    observer.observe(dropdown);
    const closeOnOutsideFocus = (event: FocusEvent) => {
      const { trigger } = useLanguageDropdownStore.getState();
      const target = event.target;
      if (target instanceof Node && !dropdown.contains(target) && !trigger?.contains(target)) {
        dropdown.hidePopover();
      }
    };
    document.addEventListener('focusin', closeOnOutsideFocus);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, { capture: true, passive: true });
    return () => {
      observer.disconnect();
      document.removeEventListener('focusin', closeOnOutsideFocus);
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [open, isPhoneViewport]);

  async function selectLanguage(id: (typeof languages)[number]['id']) {
    if (pending !== null) return;
    await choose(id, isDesktop);
    if (useLanguageStore.getState().locale === id && ref.current?.matches(':popover-open')) {
      close();
    }
  }

  return (
    <section
      id={dropdownId}
      ref={ref}
      popover="auto"
      aria-label={t('Language')}
      className="language-dropdown"
      onToggle={(event) => {
        const opened = event.newState === 'open';
        const { trigger } = useLanguageDropdownStore.getState();
        useLanguageDropdownStore.setState(opened ? { open: true } : { open: false, trigger: null });
        if (!opened) {
          event.currentTarget.style.visibility = '';
          if (!useLanguageStore.getState().pending) useLanguageStore.setState({ failure: null });
          if (trigger && !trigger.isConnected && document.activeElement === document.body) {
            activeLanguageTrigger()?.focus({ preventScroll: true });
          }
        }
      }}
    >
      <ul className="language-list">
        {languages.map(({ id, name }) => {
          const active = id === locale;
          const downloading = pending === id;
          const needsDownload = isDesktop && id !== 'en' && !packs[id];
          return (
            <li key={id} className="language-row">
              <Button
                className="language-option"
                variant="ghost"
                disabled={active}
                aria-disabled={pending !== null || undefined}
                aria-current={active ? 'true' : undefined}
                aria-label={
                  active
                    ? t('{language} is in use', { language: name })
                    : needsDownload
                      ? t('Download {language}', { language: name })
                      : t('Use {language}', { language: name })
                }
                onClick={() => void selectLanguage(id)}
                onKeyDown={(event) => {
                  if (event.key !== 'Escape') return;
                  event.preventDefault();
                  close();
                }}
              >
                <span lang={id}>{name}</span>
                {active ? <Check size={16} aria-hidden="true" /> : null}
                {needsDownload && !downloading ? <Download size={16} aria-hidden="true" /> : null}
                {downloading ? (
                  <span className="language-progress">{t('Downloading…')}</span>
                ) : null}
              </Button>
              {failure?.locale === id ? (
                <p role="alert" className="language-error">
                  {failure.reason === 'download'
                    ? t('Could not download this language. Check your connection and try again.')
                    : t('Could not save the language on this device.')}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
      {open ? <output className="sr-only">{pending ? t('Downloading…') : ''}</output> : null}
    </section>
  );
}
