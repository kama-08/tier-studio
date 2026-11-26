import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { saveBeforeDesktopExit } from '@/platform/desktop-shutdown';
import { isInstallingDesktopUpdate, useDesktopUpdates } from '@/app/desktop-updates';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/app/language';

export function DesktopQuitGuard() {
  const t = useTranslation();
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle');
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const quit = useCallback(async () => {
    if (inFlight.current) return;
    if (isInstallingDesktopUpdate(useDesktopUpdates.getState().status)) {
      await invoke('cancel_quit').catch(console.error);
      return;
    }
    inFlight.current = true;
    setStatus('saving');
    try {
      await saveBeforeDesktopExit();
      await invoke('complete_quit');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setStatus('error');
      await invoke('cancel_quit').catch(console.error);
    } finally {
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void listen('tier-studio:quit-requested', () => {
      if (!disposed) void quit();
    })
      .then(async (stop) => {
        if (disposed) {
          stop();
          return;
        }
        unlisten = stop;
        await invoke('quit_ready');
      })
      .catch(console.error);
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [quit]);

  return (
    <Dialog
      open={status !== 'idle'}
      title={status === 'error' ? t('Your changes haven’t saved') : t('Saving before quitting…')}
      onClose={() => {
        if (status === 'error') setStatus('idle');
      }}
    >
      {status === 'error' ? (
        <>
          <p role="alert">{t(error)}</p>
          <p className="dialog-help">
            {t('Stay in the app to save a project copy or resolve the error.')}
          </p>
          <div className="dialog-actions">
            <Button onClick={() => setStatus('idle')}>{t('Stay in app')}</Button>
            <Button variant="primary" onClick={() => void quit()}>
              {t('Retry and quit')}
            </Button>
          </div>
        </>
      ) : (
        <p className="text-secondary">
          {t('Waiting for your files and latest edits to finish saving.')}
        </p>
      )}
    </Dialog>
  );
}
