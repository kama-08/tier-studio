import { useState } from 'react';
import { ArrowUpRight, Download, Monitor } from 'lucide-react';
import { isDesktop } from '@/app/services';
import { publicRepository } from '@/app/distribution';
import { Button, buttonStyles } from './button';
import { Dialog } from './dialog';
import { GitHubIcon } from './github-icon';
import { useTranslation } from '@/app/language';

export function DesktopDownloadButton({ sidebar = false }: { sidebar?: boolean }) {
  const t = useTranslation();
  const [open, setOpen] = useState(false);
  if (isDesktop) return null;

  return (
    <>
      <Button
        variant={sidebar ? 'ghost' : 'secondary'}
        className={sidebar ? 'sidebar-download' : 'mt-4'}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Download size={16} aria-hidden="true" /> {t('Download desktop')}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('Download desktop')}
        className="download-dialog"
      >
        <div className="download-platform">
          <div className="download-platform-icon">
            <Monitor size={28} aria-hidden="true" />
          </div>
          <div>
            <h3>{t('Tier Studio for Windows')}</h3>
            <p>{t('Windows 10 / 11 · 64-bit .exe installer')}</p>
          </div>
        </div>
        <p className="download-detail">
          {t('Run the downloaded installer to choose the installation folder.')}
        </p>
        <div className="download-transfer">
          <h3>{t('Bring your projects')}</h3>
          <p>{t('Your browser and desktop libraries are separate.')}</p>
          <ol>
            <li>{t('Open a project in your browser and choose “Save project”.')}</li>
            <li>{t('Import the .tier file in the desktop app.')}</li>
          </ol>
        </div>
        {!publicRepository ? (
          <p className="download-detail">{t('The first desktop release is coming soon.')}</p>
        ) : null}
        {publicRepository ? (
          <>
            <div className="download-release-links">
              <a
                href={publicRepository.repository}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonStyles({ variant: 'ghost' })}
              >
                <GitHubIcon /> GitHub
                <ArrowUpRight size={14} aria-hidden="true" />
                <span className="sr-only"> {t('(opens in a new tab)')}</span>
              </a>
              <a
                href={publicRepository.releases}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonStyles({ variant: 'ghost' })}
              >
                {t('Release notes')} <ArrowUpRight size={14} aria-hidden="true" />
                <span className="sr-only"> {t('(opens in a new tab)')}</span>
              </a>
            </div>
            <div className="download-actions">
              <a
                href={publicRepository.windowsInstaller}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonStyles({ variant: 'primary' })}
              >
                <Download size={16} aria-hidden="true" /> {t('Download for Windows')}
                <span className="sr-only"> {t('(opens in a new tab)')}</span>
              </a>
            </div>
          </>
        ) : (
          <div className="download-actions">
            <Button variant="primary" disabled>
              {t('Downloads coming soon')}
            </Button>
          </div>
        )}
      </Dialog>
    </>
  );
}
