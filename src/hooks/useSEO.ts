import { useEffect } from 'react';

interface SEOOptions {
  title: string;
  description: string;
  canonicalPath?: string;
  jsonLd?: Record<string, unknown>;
}

function setMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let tag = document.querySelector(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

export function useSEO({ title, description, canonicalPath, jsonLd }: SEOOptions): void {
  useEffect(() => {
    const fullTitle = title.includes('Vashiv Digital') ? title : `${title} | Vashiv Digital`;
    document.title = fullTitle;

    setMetaTag('name', 'description', description);
    setMetaTag('property', 'og:title', fullTitle);
    setMetaTag('property', 'og:description', description);
    setMetaTag('name', 'twitter:title', fullTitle);
    setMetaTag('name', 'twitter:description', description);

    const canonicalUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${canonicalPath ?? window.location.pathname}`
        : '';

    if (canonicalUrl) {
      setMetaTag('property', 'og:url', canonicalUrl);
      let link = document.querySelector('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'canonical');
        document.head.appendChild(link);
      }
      link.setAttribute('href', canonicalUrl);
    }

    const existingScript = document.getElementById('page-json-ld');
    if (jsonLd) {
      const script = existingScript ?? document.createElement('script');
      script.id = 'page-json-ld';
      script.setAttribute('type', 'application/ld+json');
      script.textContent = JSON.stringify(jsonLd);
      if (!existingScript) {
        document.head.appendChild(script);
      }
    } else if (existingScript) {
      existingScript.remove();
    }
  }, [title, description, canonicalPath, jsonLd]);
}
