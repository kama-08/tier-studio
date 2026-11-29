import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  HardDrive,
  ShieldCheck,
  FolderOpen,
  Check,
  Palette,
  Monitor,
  Trash2,
  LoaderCircle,
} from 'lucide-react';
import { version } from '../../../package.json';
import { projects, isDesktop } from '@/app/services';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useNotice } from '@/components/ui/notice';
import { LanguageButton } from '@/components/ui/language-picker';
import { ThemeOptions, ThemeToggle } from '@/components/ui/theme-controls';
import { SidebarToggle } from '@/components/ui/sidebar-toggle';
import { useIsPhoneViewport } from '@/app/layout';
import { DesktopDownloadButton } from '@/components/ui/desktop-download';
import { DesktopUpdateSettings } from './desktop-update-settings';
import { translate, useTranslation } from '@/app/language';
import { clearAllSavedData } from '@/services/storage/clear-data';
import { subscribeToDataCleared } from '@/services/storage/data-sync';

export function SettingsPage() {
  const t = useTranslation();
  const isPhoneViewport = useIsPhoneViewport();
  const [count, setCount] = useState<number | null>(null);
  const [persisted, setPersisted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingData, setDeletingData] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const deleteTriggerRef = useRef<HTMLButtonElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const wasDeleteOpen = useRef(false);
  const deleteDescriptionId = useId();
  const show = useNotice((state) => state.show);

  const refreshProjectCount = useCallback(
    (reportError: boolean) => {
      void projects
        .list()
        .then((list) => setCount(list.length))
        .catch(() => {
          if (reportError) show(translate('Could not read local storage.'), true);
        });
    },
    [show],
  );

  useEffect(() => {
    refreshProjectCount(true);
    void navigator.storage
      ?.persisted?.()
      .then(setPersisted)
      .catch(() => {});
    return subscribeToDataCleared(() => refreshProjectCount(false));
  }, [refreshProjectCount]);

  useEffect(() => {
    if (deleteOpen) {
      wasDeleteOpen.current = true;
      return;
    }
    if (!wasDeleteOpen.current) return;
    wasDeleteOpen.current = false;
    if (
      document.activeElement === document.body ||
      !deleteTriggerRef.current?.contains(document.activeElement)
    ) {
      deleteTriggerRef.current?.focus();
    }
  }, [deleteOpen]);

  useEffect(() => {
    if (deleteOpen && !deletingData && deleteError) {
      cancelButtonRef.current?.focus();
    }
  }, [deleteOpen, deletingData, deleteError]);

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

  function openDeleteDialog() {
    setDeleteError('');
    setDeleteOpen(true);
  }

  function closeDeleteDialog() {
    if (deletingData) return;
    setDeleteError('');
    setDeleteOpen(false);
  }

  async function confirmDeleteAllData() {
    if (deletingData) return;
    setDeletingData(true);
    setDeleteError('');
    try {
      await clearAllSavedData();
      setCount(0);
      setDeleteOpen(false);
      show(translate('All saved data has been deleted.'));
    } catch {
      setDeleteError('Could not delete all saved data. Try again.');
      refreshProjectCount(false);
    } finally {
      setDeletingData(false);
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
          <section className="settings-card settings-card-wide settings-card-danger">
            <Trash2 size={20} aria-hidden="true" />
            <div>
              <h2>{t('Delete all saved data')}</h2>
              <p>
                {t(
                  'Remove all projects, images, saved styles, preferences, and downloaded languages saved by Tier Studio on this device.',
                )}
              </p>
              <Button
                ref={deleteTriggerRef}
                variant="danger"
                className="mt-4 settings-danger-button"
                aria-haspopup="dialog"
                disabled={deletingData}
                onClick={openDeleteDialog}
              >
                <Trash2 size={16} aria-hidden="true" /> {t('Delete all saved data')}
              </Button>
            </div>
          </section>
        </div>
        <p className="settings-version">Tier Studio · v{version}</p>
      </div>
      <Dialog
        open={deleteOpen}
        onClose={closeDeleteDialog}
        title={t('Delete all saved data?')}
        describedBy={deleteDescriptionId}
        dismissible={!deletingData}
        className="delete-data-dialog"
      >
        <div id={deleteDescriptionId}>
          <p className="text-secondary">
            {t('This permanently deletes all Tier Studio data stored in this app on this device:')}
          </p>
          <ul className="delete-data-scope">
            <li>{t('All projects and imported images')}</li>
            <li>{t('Your saved styles')}</li>
            <li>{t('Theme, sidebar, and language preferences')}</li>
            <li>{t('Downloaded language packs')}</li>
          </ul>
          <p className="dialog-help">
            {t(
              'Exported .tier and PNG files, other browser or desktop installations, and the offline app are not affected. This cannot be undone.',
            )}
          </p>
        </div>
        {deletingData ? (
          <output className="delete-data-status">
            <LoaderCircle size={15} aria-hidden="true" className="animate-spin" />
            {t('Deleting saved data…')}
          </output>
        ) : null}
        {deleteError ? (
          <p role="alert" className="delete-data-error">
            {t(deleteError)}
          </p>
        ) : null}
        <div className="dialog-actions">
          <Button
            ref={cancelButtonRef}
            data-dialog-initial-focus=""
            disabled={deletingData}
            onClick={closeDeleteDialog}
          >
            {t('Cancel')}
          </Button>
          <Button
            variant="danger"
            className="settings-danger-button"
            disabled={deletingData}
            onClick={() => void confirmDeleteAllData()}
          >
            {deletingData ? t('Deleting…') : deleteError ? t('Try again') : t('Delete all data')}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
