import { useEffect } from 'react';
import { isDesktop } from './services';
import {
  buildCanonicalUrl,
  HOME_DESCRIPTION,
  HOME_TITLE,
  PUBLIC_SITE_ORIGIN,
  SITE_NAME,
} from './seo-config';

export interface RouteMetadata {
  title: string;
  description: string;
  indexable: boolean;
  canonicalHref: string | null;
}

export function getRouteMetadata(
  pathname: string,
  options: { notFound?: boolean; siteOrigin?: string } = {},
): RouteMetadata {
  const siteOrigin = options.siteOrigin ?? PUBLIC_SITE_ORIGIN;
  if (options.notFound) {
    return {
      title: `Page Not Found | ${SITE_NAME}`,
      description: HOME_DESCRIPTION,
      indexable: false,
      canonicalHref: null,
    };
  }
  if (pathname === '/' || pathname === '') {
    return {
      title: HOME_TITLE,
      description: HOME_DESCRIPTION,
      indexable: true,
      canonicalHref: buildCanonicalUrl('/', siteOrigin),
    };
  }
  if (pathname === '/settings' || pathname.startsWith('/settings/')) {
    return {
      title: `Settings | ${SITE_NAME}`,
      description: HOME_DESCRIPTION,
      indexable: false,
      canonicalHref: null,
    };
  }
  if (pathname.startsWith('/projects/')) {
    return {
      title: `Editor | ${SITE_NAME}`,
      description: HOME_DESCRIPTION,
      indexable: false,
      canonicalHref: null,
    };
  }
  return {
    title: `Page Not Found | ${SITE_NAME}`,
    description: HOME_DESCRIPTION,
    indexable: false,
    canonicalHref: null,
  };
}

function setHeadMeta(name: string, content: string | null) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (content === null) {
    element?.remove();
    return;
  }
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute('name', name);
    document.head.append(element);
  }
  element.setAttribute('content', content);
}

function setCanonicalLink(href: string | null) {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (href === null) {
    element?.remove();
    return;
  }
  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', 'canonical');
    document.head.append(element);
  }
  element.setAttribute('href', href);
}

export function usePageMetadata(pathname: string, options?: { notFound?: boolean }) {
  const notFound = options?.notFound ?? false;
  useEffect(() => {
    const metadata = getRouteMetadata(pathname, { notFound });
    document.title = metadata.title;
    if (isDesktop) return;
    setHeadMeta('description', metadata.description);
    setHeadMeta('robots', metadata.indexable ? null : 'noindex, nofollow');
    setCanonicalLink(metadata.canonicalHref);
  }, [notFound, pathname]);
}
