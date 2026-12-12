import { describe, expect, it } from 'vitest';
import {
  EVENT_CATEGORIES,
  getCategoryImage,
  getCategoryLabel,
} from '../src/utils/categories';

describe('Event Categories Metadata & Local Images', () => {
  it('defines all 9 required category filter tabs starting with All Events', () => {
    const labels = EVENT_CATEGORIES.map((item) => item.label);
    expect(labels).toEqual([
      'All Events',
      'Music',
      'Sports',
      'Comedy',
      'Conference',
      'Workshop',
      'Festival',
      'Theatre',
      'Technology',
    ]);
  });

  it('maps each category (and legacy concert alias) to local assets cleanly', () => {
    expect(getCategoryImage('music')).toBe('/images/cat-music.jpg');
    expect(getCategoryImage('concert')).toBe('/images/cat-music.jpg');
    expect(getCategoryImage('CONFERENCE')).toBe('/images/cat-conference.jpg');
    expect(getCategoryImage('technology')).toBe('/images/cat-technology.jpg');
    expect(getCategoryImage('festival')).toBe('/images/cat-festival.jpg');
    expect(getCategoryImage('unknown-category')).toBe('/images/hero-banner.jpg');
    expect(getCategoryLabel('concert')).toBe('Concert');
  });
});
