import { createRootRoute, Link, Outlet, useRouterState } from '@tanstack/react-router';
import { ArrowUpRight, Grid2X2, Settings2, HardDrive } from 'lucide-react';
import { Notice } from '@/components/ui/notice';
import { Button } from '@/components/ui/button';
import { useThemeSynchronization } from '@/app/theme';
import { isPhonePinnedSidebarRoute, useIsPhoneViewport, useSidebarStore } from '@/app/layout';
import { isDesktop } from '@/app/services';
import { publicRepository } from '@/app/distribution';
import { DesktopDownloadButton } from '@/components/ui/desktop-download';
import { GitHubIcon } from '@/components/ui/github-icon';
import { LanguageButton, LanguageDropdown } from '@/components/ui/language-picker';
import { ThemeToggle } from '@/components/ui/theme-controls';
import { WebUpdatePrompt } from '@/components/ui/web-update-prompt';
import { useTranslation } from '@/app/language';
import { usePageMetadata } from '@/app/seo';

export const Route = createRootRoute({
  component: RootLayout,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function RouteError({ error, reset }: { error: unknown; reset: () => void }) {
  const t = useTranslation();
  return (
    <div className="error-page">
      <h1 className="font-display text-3xl">{t('Something needs another try.')}</h1>
      <p>{t(error instanceof Error ? error.message : 'Please try opening this page again.')}</p>
      <Button onClick={reset}>{t('Try again')}</Button>
      <Link to="/">{t('Back to projects')}</Link>
    </div>
  );
}

function RouteNotFound() {
  const t = useTranslation();
  return (
    <div className="error-page">
      <h1 className="font-display text-3xl">{t('This page wandered off.')}</h1>
      <Link to="/">{t('Back to projects')}</Link>
    </div>
  );
}

function RootLayout() {
  const t = useTranslation();
  useThemeSynchronization();
  const savedSidebarVisible = useSidebarStore((state) => state.visible);
  const isPhoneViewport = useIsPhoneViewport();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const notFound = useRouterState({
    select: (state) =>
      state.matches.some((match) => match.status === 'notFound' || Boolean(match._notFound)),
  });
  usePageMetadata(pathname, { notFound });
  const inEditor = pathname.startsWith('/projects/');
  const phonePinnedNav = isPhoneViewport && isPhonePinnedSidebarRoute(pathname);
  const sidebarVisible = savedSidebarVisible || phonePinnedNav;
  return (
    <div
      className="app-shell"
      data-sidebar={sidebarVisible ? 'open' : 'closed'}
      data-phone-nav={phonePinnedNav ? 'true' : undefined}
    >
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
      >
        {t('Skip to content')}
      </a>
      <aside id="app-sidebar" className="sidebar" aria-label={t('Sidebar')} inert={!sidebarVisible}>
        <Link to="/" className="brand" aria-label={t('Tier Studio home')}>
          <img className="brand-mark" src="/icon.svg" width="26" height="26" alt="" />
          <span>Tier Studio</span>
        </Link>
        <nav aria-label={t('Main navigation')}>
          <p className="nav-section-label" aria-hidden="true">
            {t('Workspace')}
          </p>
          <Link
            to="/"
            activeOptions={{ exact: true }}
            className={inEditor ? 'nav-link nav-link-active' : 'nav-link'}
            activeProps={{ className: 'nav-link nav-link-active' }}
          >
            <Grid2X2 size={18} aria-hidden="true" /> {t('My projects')}
          </Link>
          <Link
            to="/settings"
            className="nav-link"
            activeProps={{ className: 'nav-link nav-link-active' }}
          >
            <Settings2 size={18} aria-hidden="true" /> {t('Settings')}
          </Link>
        </nav>
        {phonePinnedNav ? (
          <div className="sidebar-phone-actions">
            <LanguageButton compact />
            <ThemeToggle />
          </div>
        ) : null}
        <div className="sidebar-bottom">
          {!isDesktop ? (
            <div className="sidebar-download-actions">
              <DesktopDownloadButton sidebar />
              {publicRepository ? (
                <a
                  href={publicRepository.repository}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sidebar-github"
                >
                  <GitHubIcon /> GitHub
                  <ArrowUpRight size={13} aria-hidden="true" />
                  <span className="sr-only"> {t('(opens in a new tab)')}</span>
                </a>
              ) : null}
            </div>
          ) : null}
          <div className="sidebar-version">
            <span className="sidebar-version-icon" aria-hidden="true">
              <HardDrive size={15} />
            </span>
            <span>
              <strong>{t('Local workspace')}</strong>
              <small>{t('Saved on this device')}</small>
            </span>
          </div>
        </div>
      </aside>
      <main
        className="main-content"
        id="main-content"
        tabIndex={-1}
        data-editor={inEditor ? 'true' : undefined}
      >
        <Outlet />
      </main>
      <LanguageDropdown pathname={pathname} />
      <Notice />
      <WebUpdatePrompt />
    </div>
  );
}
