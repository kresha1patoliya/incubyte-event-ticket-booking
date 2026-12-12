export interface EventCategoryMeta {
  id: string;
  label: string;
}

export const EVENT_CATEGORIES: readonly EventCategoryMeta[] = [
  { id: '', label: 'All Events' },
  { id: 'music', label: 'Music' },
  { id: 'sports', label: 'Sports' },
  { id: 'comedy', label: 'Comedy' },
  { id: 'conference', label: 'Conference' },
  { id: 'workshop', label: 'Workshop' },
  { id: 'festival', label: 'Festival' },
  { id: 'theatre', label: 'Theatre' },
  { id: 'technology', label: 'Technology' },
];

export const EVENT_FORM_CATEGORIES: readonly EventCategoryMeta[] = [
  { id: 'music', label: 'Music' },
  { id: 'concert', label: 'Concert' },
  { id: 'sports', label: 'Sports' },
  { id: 'comedy', label: 'Comedy' },
  { id: 'conference', label: 'Conference' },
  { id: 'workshop', label: 'Workshop' },
  { id: 'festival', label: 'Festival' },
  { id: 'theatre', label: 'Theatre' },
  { id: 'technology', label: 'Technology' },
];

const CATEGORY_IMAGE_MAP: Record<string, string> = {
  music: '/images/cat-music.jpg',
  concert: '/images/cat-music.jpg',
  sports: '/images/cat-sports.jpg',
  comedy: '/images/cat-comedy.jpg',
  conference: '/images/cat-conference.jpg',
  workshop: '/images/cat-workshop.jpg',
  festival: '/images/cat-festival.jpg',
  theatre: '/images/cat-theatre.jpg',
  technology: '/images/cat-technology.jpg',
};

const CATEGORY_BADGE_MAP: Record<string, string> = {
  music: 'bg-purple-100 text-purple-800 ring-purple-200',
  concert: 'bg-purple-100 text-purple-800 ring-purple-200',
  sports: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  comedy: 'bg-amber-100 text-amber-800 ring-amber-200',
  conference: 'bg-indigo-100 text-indigo-800 ring-indigo-200',
  workshop: 'bg-sky-100 text-sky-800 ring-sky-200',
  festival: 'bg-fuchsia-100 text-fuchsia-800 ring-fuchsia-200',
  theatre: 'bg-rose-100 text-rose-800 ring-rose-200',
  technology: 'bg-violet-100 text-violet-800 ring-violet-200',
};

export function getCategoryImage(category: string): string {
  const normalized = category.trim().toLowerCase();
  return CATEGORY_IMAGE_MAP[normalized] ?? '/images/hero-banner.jpg';
}

export function getCategoryLabel(category: string): string {
  const normalized = category.trim().toLowerCase();
  if (!normalized) return 'Event';
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

export function getCategoryBadgeClass(category: string): string {
  const normalized = category.trim().toLowerCase();
  return CATEGORY_BADGE_MAP[normalized] ?? 'bg-indigo-100 text-indigo-800 ring-indigo-200';
}
