import { useEffect } from 'react';
import { SITE_URL } from '@/constants';
import { BRAND_META } from '@/constants/marketing';

interface SeoHeadProps {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

function setMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(url: string): void {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', url);
}

/**
 * Lightweight per-route SEO head manager (title, meta, Open Graph, Twitter, canonical, JSON-LD).
 * Zero external dependencies and full SPA cleanup on route transitions.
 */
export function SeoHead({ title, description, path, noIndex = false, jsonLd }: SeoHeadProps) {
  useEffect(() => {
    const origin =
      typeof window !== 'undefined' && window.location.hostname !== 'localhost'
        ? window.location.origin
        : SITE_URL;
    const canonicalUrl = `${origin}${path}`;
    const fullTitle = title.includes(BRAND_META.name) ? title : `${title} | ${BRAND_META.name}`;

    document.title = fullTitle;
    setMetaTag('name', 'description', description);
    setMetaTag('name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow');
    setMetaTag('property', 'og:title', fullTitle);
    setMetaTag('property', 'og:description', description);
    setMetaTag('property', 'og:url', canonicalUrl);
    setMetaTag('name', 'twitter:title', fullTitle);
    setMetaTag('name', 'twitter:description', description);
    setCanonical(canonicalUrl);

    const scriptId = 'rentive-route-jsonld';
    const existing = document.getElementById(scriptId);
    if (existing) existing.remove();

    let createdScript: HTMLScriptElement | null = null;
    if (jsonLd) {
      createdScript = document.createElement('script');
      createdScript.id = scriptId;
      createdScript.type = 'application/ld+json';
      createdScript.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(createdScript);
    }

    return () => {
      if (createdScript && createdScript.parentNode) {
        createdScript.parentNode.removeChild(createdScript);
      }
    };
  }, [title, description, path, noIndex, jsonLd]);

  return null;
}
