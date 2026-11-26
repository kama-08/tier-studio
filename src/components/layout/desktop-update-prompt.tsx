import { useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import { useDesktopUpdates } from '@/app/desktop-updates';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useTranslation } from '@/app/language';

export function DesktopUpdatePrompt() {
  const t = useTranslation();
  const { status, start, install, dismiss } = useDesktopUpdates();
  useEffect(() => {
    void start();
  }, [start]);

  const isInstalling = status.type === 'installing';
  const hasError = status.type === 'install-error';

  return (
    <>
      {status.type === 'available' && status.announce ? (
        <section className="update-notice" aria-label={t('Desktop update')}>
          <output className="update-notice-heading">
            <RefreshCw size={16} aria-hidden="true" />
            <strong>
              {t('Tier Studio v{version} is available', { version: status.update.version })}
            </strong>
          </output>
          <p>{t('Tier Studio will save your changes and restart when you install the update.')}</p>
          <div className="update-notice-actions">
            <Button variant="primary" size="sm" onClick={() => void install()}>
              {t('Install update')}
            </Button>
            <Button variant="ghost" size="sm" onClick={dismiss}>
              {t('Later')}
            </Button>
          </div>
        </section>
      ) : null}
      <Dialog
        open={isInstalling || hasError}
        title={hasError ? t('Update paused') : t('Updating Tier Studio')}
        dismissible={!isInstalling}
        onClose={() => {
          if (hasError) dismiss();
        }}
      >
        {hasError ? (
          <>
            <p role="alert">{t(status.message)}</p>
            <div className="dialog-actions">
              <Button onClick={dismiss}>{t('Back to app')}</Button>
              <Button variant="primary" onClick={() => void install()}>
                {t('Retry update')}
              </Button>
            </div>
          </>
        ) : null}
        {isInstalling ? (
          <>
            <output className="block text-secondary">
              {status.stage === 'download' && t('Downloading and verifying the update…')}
              {status.stage === 'save' && t('Saving your latest changes…')}
              {status.stage === 'install' && t('Starting the Windows installer…')}
            </output>
            {status.stage === 'download' ? (
              <progress
                aria-label={t('Update download progress')}
                className="mt-4 w-full"
                max={100}
                value={status.percent ?? undefined}
              />
            ) : null}
          </>
        ) : null}
      </Dialog>
    </>
  );
}
