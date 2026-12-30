/**
 * Validates external or relative URLs on the client before rendering links or images.
 */
export function isSafeHref(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.includes('\\');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatReleaseStatusTone(status: string): string {
  switch (status) {
    case 'Available on Google Play':
    case 'Official APK Available':
      return 'text-emerald-300';
    case 'Testing':
      return 'text-sky-300';
    case 'In Development':
      return 'text-amber-300';
    default:
      return 'text-[#A7B3C5]';
  }
}
