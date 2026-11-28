import { useId } from 'react';
import { Check, Download, Languages } from 'lucide-react';
import { languages } from '@/app/language-catalog';
import { useLanguageStore, useTranslation } from '@/app/language';
import { isDesktop } from '@/app/services';
import { Button } from '@/components/ui/button';

export function LanguageSettings() {
  const t = useTranslation();
  const heading = useId();
  const { locale, packs, pending, failure, choose } = useLanguageStore();

  return (
    <section className="settings-card settings-card-wide" aria-labelledby={heading}>
      <Languages size={20} aria-hidden="true" />
      <div className="language-settings">
        <h2 id={heading}>{t('Language')}</h2>
        <p>
          {isDesktop
            ? t('Download a language to use it offline.')
            : t('Choose a language. It will be saved on this device for offline use.')}
        </p>
        <ul className="language-list">
          {languages.map(({ id, name }) => {
            const active = id === locale;
            const downloading = pending === id;
            const needsDownload = isDesktop && id !== 'en' && !packs[id];
            return (
              <li key={id} className="language-row" data-active={active ? 'true' : undefined}>
                <div className="language-option">
                  <span lang={id} className="language-name">
                    {name}
                  </span>
                  <Button
                    variant="ghost"
                    disabled={pending !== null || active}
                    aria-current={active ? 'true' : undefined}
                    aria-label={
                      active
                        ? t('{language} is in use', { language: name })
                        : needsDownload
                          ? t('Download {language}', { language: name })
                          : t('Use {language}', { language: name })
                    }
                    onClick={() => void choose(id, isDesktop)}
                  >
                    {active ? <Check size={16} aria-hidden="true" /> : null}
                    {needsDownload && !downloading ? (
                      <Download size={16} aria-hidden="true" />
                    ) : null}
                    {downloading
                      ? t('Downloading…')
                      : active
                        ? t('In use')
                        : needsDownload
                          ? t('Download')
                          : t('Use language')}
                  </Button>
                </div>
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
        <output className="sr-only">{pending ? t('Downloading…') : ''}</output>
      </div>
    </section>
  );
}
