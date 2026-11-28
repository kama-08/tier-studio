import { useEffect, useState } from 'react';
import { HardDrive, ShieldCheck, FolderOpen, Check, Palette, Monitor } from 'lucide-react';
import { version } from '../../../package.json';
import { projects, isDesktop } from '@/app/services';
import { Button } from '@/components/ui/button';
import { useNotice } from '@/components/ui/notice';
import { LanguageButton } from '@/components/ui/language-picker';
import { ThemeOptions, ThemeToggle } from '@/components/ui/theme-controls';
import { SidebarToggle } from '@/components/ui/sidebar-toggle';
import { useIsPhoneViewport } from '@/app/layout';
import { DesktopDownloadButton } from '@/components/ui/desktop-download';
import { DesktopUpdateSettings } from './desktop-update-settings';
import { translate, useTranslation } from '@/app/language';

export function SettingsPage() {
  const t = useTranslation();
  const isPhoneViewport = useIsPhoneViewport();
  const [count, setCount] = useState<number | null>(null);
  const [persisted, setPersisted] = useState(false);
  const [busy, setBusy] = useState(false);
  const show = useNotice((state) => state.show);
  useEffect(() => {
    void projects
      .list()
      .then((list) => setCount(list.length))
      .catch(() => show(translate('Could not read local storage.'), true));
    void navigator.storage
      ?.persisted?.()
      .then(setPersisted)
      .catch(() => {});
  }, [show]);
  async function keepStorage() {
    setBusy(true);
    try {
      const result = await navigator.storage.persist();
      setPersisted(result);
      show(
        result
          ? t('Your browser will keep this app’s storage.')
          : t('Your browser manages storage automatically. Keep project file backups, too.'),
        !result,
      );
    } catch {
      show(t('Your browser could not enable persistent storage.'), true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {!isPhoneViewport ? (
        <header className="page-topbar">
          <div className="topbar-leading">
            <SidebarToggle />
            <span>{t('Workspace / Settings')}</span>
          </div>
          <div className="topbar-actions">
            <LanguageButton />
            <ThemeToggle />
          </div>
        </header>
      ) : null}
      <div className="settings-page">
        <div className="workspace-heading">
          <div>
            <h1>{t('Settings')}</h1>
            <p>{t('Manage your appearance, storage, and desktop app.')}</p>
          </div>
        </div>
        <div className="settings-grid">
          <section className="settings-card settings-card-wide">
            <Palette size={20} aria-hidden="true" />
            <div className="appearance-settings">
              <h2>{t('Appearance')}</h2>
              <p>{t('Choose a theme, or follow your device’s appearance.')}</p>
              <ThemeOptions />
            </div>
          </section>
          <section className="settings-card">
            <HardDrive size={20} aria-hidden="true" />
            <div>
              <h2>{t('Saved on this device')}</h2>
              <p>
                {count === null
                  ? t('Reading your library…')
                  : count === 1
                    ? t('1 project lives here.')
                    : t('{count} projects live here.', { count })}{' '}
                {t(
                  'Your browser and desktop libraries are separate. Move projects between them with a .tier file.',
                )}
              </p>
            </div>
          </section>
          {!isDesktop && typeof navigator.storage?.persist === 'function' ? (
            <section className="settings-card">
              <ShieldCheck size={20} aria-hidden="true" />
              <div>
                <h2>{t('Keep local storage')}</h2>
                <p>
                  {t(
                    'Ask your browser to keep your projects when it makes room for other sites. Export important projects for a backup.',
                  )}
                </p>
                <Button
                  className="mt-4"
                  disabled={persisted || busy}
                  onClick={() => void keepStorage()}
                >
                  {persisted ? (
                    <>
                      <Check size={16} /> {t('Storage protected')}
                    </>
                  ) : (
                    t('Keep my projects on this device')
                  )}
                </Button>
              </div>
            </section>
          ) : null}
          <section className="settings-card">
            <FolderOpen size={20} aria-hidden="true" />
            <div>
              <h2>{t('Project files and backups')}</h2>
              <p>
                {t(
                  '“Save project” in the editor creates a .tier file with your tiers and images. Import it on another device to keep editing. “Export PNG” makes an image of the ranked board.',
                )}
              </p>
            </div>
          </section>
          {isDesktop ? (
            <DesktopUpdateSettings />
          ) : (
            <section className="settings-card">
              <Monitor size={20} aria-hidden="true" />
              <div>
                <h2>{t('Desktop app')}</h2>
                <p>
                  {t('Download Tier Studio for Windows. Move your projects with a .tier file.')}
                </p>
                <DesktopDownloadButton />
              </div>
            </section>
          )}
        </div>
        <p className="settings-version">Tier Studio · v{version}</p>
      </div>
    </>
  );
}
