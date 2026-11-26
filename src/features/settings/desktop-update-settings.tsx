import { RefreshCw } from 'lucide-react';
import { useDesktopUpdates } from '@/app/desktop-updates';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/app/language';

export function DesktopUpdateSettings() {
  const t = useTranslation();
  const { enabled, status, check, install } = useDesktopUpdates();
  if (!enabled) return null;

  const checking = status.type === 'checking';
  const available = status.type === 'available';
  const busy = status.type === 'installing' || status.type === 'install-error';

  return (
    <section className="settings-card">
      <RefreshCw size={22} aria-hidden="true" />
      <div>
        <h2>{t('Desktop updates')}</h2>
        <output className="block text-secondary">
          {checking && t('Checking for a new version…')}
          {status.type === 'idle' && t('Tier Studio checks for updates when it starts.')}
          {status.type === 'current' && t('Tier Studio is up to date.')}
          {status.type === 'check-error' && t('Could not check for updates. Try again.')}
          {available &&
            t('Tier Studio v{version} is available. The app will restart after installation.', {
              version: status.update.version,
            })}
        </output>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button disabled={checking || busy} onClick={() => void check()}>
            {t('Check for updates')}
          </Button>
          {available ? (
            <Button variant="primary" onClick={() => void install()}>
              {t('Install update')}
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
