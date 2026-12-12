import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownRight,
  Calendar,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { BookingModal } from '../components/BookingModal';
import { CategoryIcon } from '../components/CategoryIcon';
import { EventCoverImage } from '../components/EventCoverImage';
import { EventDetailsModal } from '../components/EventDetailsModal';
import { useAuth } from '../context/useAuth';
import {
  bookEventTickets,
  fetchUpcomingEvents,
  searchEvents,
} from '../services/apiClient';
import type { EventItem, EventSearchParams } from '../types/api';
import {
  EVENT_CATEGORIES,
  EVENT_FORM_CATEGORIES,
  getCategoryBadgeClass,
  getCategoryLabel,
} from '../utils/categories';
import { formatCurrency, formatDateTime, hasEventStarted } from '../utils/format';

const EMPTY_FILTERS: EventSearchParams = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

function hasAnyFilter(params: EventSearchParams): boolean {
  return Object.values(params).some((v) => typeof v === 'string' && v.trim().length > 0);
}

export function EventsDashboardPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [catalogEvents, setCatalogEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [filters, setFilters] = useState<EventSearchParams>(EMPTY_FILTERS);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [detailsEvent, setDetailsEvent] = useState<EventItem | null>(null);
  const [activeSearch, setActiveSearch] = useState<EventSearchParams | null>(null);

  const loadEvents = useCallback(
    async (searchParams: EventSearchParams | null = null) => {
      if (!token) return;
      setLoading(true);
      setError(null);
      try {
        const result = searchParams
          ? await searchEvents(token, searchParams)
          : await fetchUpcomingEvents(token);
        setEvents(result);
        if (!searchParams) {
          setCatalogEvents(result);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load events.');
      } finally {
        setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    if (!token) return;
    let active = true;

    fetchUpcomingEvents(token)
      .then((result) => {
        if (active) {
          setEvents(result);
          setCatalogEvents(result);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load events.');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  const validateAndSearch = async (nextFilters: EventSearchParams) => {
    setSuccessMessage(null);

    if (
      nextFilters.minPrice &&
      nextFilters.maxPrice &&
      Number(nextFilters.minPrice) > Number(nextFilters.maxPrice)
    ) {
      setError('Minimum price (₹) cannot be greater than maximum price (₹).');
      return;
    }
    if (
      nextFilters.startDate &&
      nextFilters.endDate &&
      nextFilters.startDate > nextFilters.endDate
    ) {
      setError('Start date cannot be after end date.');
      return;
    }

    if (!hasAnyFilter(nextFilters)) {
      setActiveSearch(null);
      await loadEvents(null);
      return;
    }

    setActiveSearch(nextFilters);
    await loadEvents(nextFilters);
  };

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    await validateAndSearch(filters);
  };

  const handleCategorySelect = async (categoryId: string) => {
    const nextFilters = { ...filters, category: categoryId };
    setFilters(nextFilters);
    await validateAndSearch(nextFilters);
  };

  const handleReset = async () => {
    setFilters(EMPTY_FILTERS);
    setActiveSearch(null);
    setSuccessMessage(null);
    await loadEvents(null);
  };

  const handleConfirmBooking = async (eventId: string, tickets: number) => {
    if (!token) return;
    const booking = await bookEventTickets(token, eventId, tickets);
    setSelectedEvent(null);
    setSuccessMessage(
      `Booked ${booking.tickets} ticket${booking.tickets > 1 ? 's' : ''} for ${booking.event.name} (${formatCurrency(booking.totalPrice)}).`,
    );
    await loadEvents(activeSearch);
  };

  const scrollToCatalog = () => {
    const el = document.getElementById('events-catalog');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const statsSource = catalogEvents.length > 0 ? catalogEvents : events;
  const totalSeatsOpen = statsSource.reduce((sum, item) => sum + item.seatsAvailable, 0);
  const categoryCount = new Set(
    statsSource.map((item) => item.category.trim().toLowerCase()),
  ).size;
  const startingPrice =
    statsSource.length > 0
      ? Math.min(...statsSource.map((item) => item.ticketPrice))
      : null;

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-indigo-950 shadow-xl shadow-indigo-950/15">
        <img
          src="/images/hero-banner.jpg"
          alt="Live events amphitheatre crowd under purple stage spotlights"
          className="absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-indigo-950/95 via-purple-900/85 to-indigo-800/75"
        />

        <div className="relative z-10 px-6 py-10 sm:px-10 sm:py-12 lg:px-12 lg:py-14">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold tracking-wide text-indigo-100 backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                Live Event Discovery &amp; Instant INR Booking
              </span>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
                Discover. Book. Experience.
              </h1>
              <p className="mt-3 max-w-xl text-base text-indigo-100 sm:text-lg">
                Explore exciting events and create unforgettable memories.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={scrollToCatalog}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-indigo-900 shadow-lg shadow-indigo-950/30 transition-all hover:-translate-y-0.5 hover:bg-indigo-50"
                >
                  <span>Explore Events</span>
                  <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <Link
                  to="/bookings"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                >
                  <Ticket className="h-4 w-4" aria-hidden="true" />
                  <span>View My Bookings</span>
                </Link>
              </div>
            </div>

            {/* Dynamic Real-Data Hero Statistics */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-md">
                <p className="text-xs font-medium text-indigo-200">Live Events</p>
                <p className="mt-1 text-2xl font-extrabold text-white">
                  {statsSource.length}
                </p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-md">
                <p className="text-xs font-medium text-indigo-200">Seats Open</p>
                <p className="mt-1 text-2xl font-extrabold text-white">
                  {totalSeatsOpen.toLocaleString('en-IN')}
                </p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-md">
                <p className="text-xs font-medium text-indigo-200">Categories</p>
                <p className="mt-1 text-2xl font-extrabold text-white">
                  {categoryCount}
                </p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-md">
                <p className="text-xs font-medium text-indigo-200">Starting From</p>
                <p className="mt-1 text-xl font-extrabold text-white">
                  {startingPrice !== null ? formatCurrency(startingPrice) : '—'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Category Filter Strip */}
      <section aria-label="Event categories" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-indigo-900/70">
            Browse by Category
          </h2>
          <span className="text-xs text-slate-500">
            Sample fictional demonstration events for Ahmedabad &amp; Gujarat
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {EVENT_CATEGORIES.map((category) => {
            const isSelected =
              (filters.category ?? '').trim().toLowerCase() === category.id;

            return (
              <button
                key={category.label}
                type="button"
                aria-pressed={isSelected}
                onClick={() => void handleCategorySelect(category.id)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                  isSelected
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/25'
                    : 'border border-indigo-100 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700'
                }`}
              >
                <CategoryIcon categoryId={category.id} className="h-4 w-4" />
                <span>{category.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Search & Filters + Upcoming Events Catalog */}
      <section id="events-catalog" className="scroll-mt-24 space-y-6">
        <form
          onSubmit={handleSearch}
          className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Search &amp; Filter Events
                </h2>
                <p className="text-xs text-slate-500">
                  Refine by title, city venue, category, date window, or INR budget
                </p>
              </div>
            </div>

            <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              Showing {events.length}{' '}
              {activeSearch ? 'matching' : 'upcoming'}{' '}
              {events.length === 1 ? 'event' : 'events'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="filter-name"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Search Name
              </label>
              <div className="relative mt-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="filter-name"
                  type="text"
                  value={filters.name ?? ''}
                  onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Event name..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pr-3 pl-9 text-sm text-slate-900 transition-colors focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="filter-venue"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Venue
              </label>
              <div className="relative mt-1">
                <MapPin
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="filter-venue"
                  type="text"
                  value={filters.venue ?? ''}
                  onChange={(e) => setFilters((f) => ({ ...f, venue: e.target.value }))}
                  placeholder="City or venue..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pr-3 pl-9 text-sm text-slate-900 transition-colors focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="filter-category"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Category
              </label>
              <select
                id="filter-category"
                value={filters.category ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 transition-colors focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="">All Categories</option>
                {EVENT_FORM_CATEGORIES.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="filter-min-price"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Min Price (₹)
                </label>
                <input
                  id="filter-min-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={filters.minPrice ?? ''}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, minPrice: e.target.value }))
                  }
                  placeholder="0"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label
                  htmlFor="filter-max-price"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Max Price (₹)
                </label>
                <input
                  id="filter-max-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={filters.maxPrice ?? ''}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, maxPrice: e.target.value }))
                  }
                  placeholder="1500"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="filter-start-date"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Start Date
              </label>
              <input
                id="filter-start-date"
                type="date"
                value={filters.startDate ?? ''}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, startDate: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="filter-end-date"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                End Date
              </label>
              <input
                id="filter-end-date"
                type="date"
                value={filters.endDate ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="flex flex-wrap items-end gap-2.5 sm:col-span-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/25 transition-all hover:from-indigo-700 hover:to-purple-700"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>Search</span>
              </button>
              <button
                type="button"
                onClick={() => void handleReset()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reset Filters</span>
              </button>
            </div>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Upcoming Events
            </h2>
            <p className="text-sm text-slate-600">
              Pick an event card below to inspect full details or book tickets in INR.
            </p>
          </div>
        </div>

        {successMessage && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 shadow-xs"
          >
            <span>{successMessage}</span>
            <Link to="/bookings" className="font-bold underline hover:text-emerald-700">
              Go to My Bookings
            </Link>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 shadow-xs"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-indigo-100 bg-white p-12 text-center shadow-sm">
            <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-3 border-indigo-200 border-t-indigo-600" />
            <p className="text-sm font-medium text-slate-600">
              Loading upcoming events...
            </p>
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-indigo-200 bg-white p-12 text-center shadow-xs">
            <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Search className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">
              No upcoming events found
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
              No events match your current category, venue, date, or INR price filters.
            </p>
            <button
              type="button"
              onClick={() => void handleReset()}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-purple-700"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset Filters</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {events.map((event) => {
              const soldOut = event.seatsAvailable === 0;
              const started = hasEventStarted(event.dateTime);
              const lowSeats = !soldOut && event.seatsAvailable <= 20;
              const disabled = soldOut || started;

              const seatBarWidth = soldOut
                ? '0%'
                : `${Math.min(100, Math.max(12, Math.round((event.seatsAvailable / 250) * 100)))}%`;

              return (
                <article
                  key={event.id}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-indigo-100/90 bg-white shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-900/10"
                >
                  <div>
                    <div className="relative h-44 w-full overflow-hidden bg-indigo-950">
                      <EventCoverImage
                        category={event.category}
                        alt={event.name}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent"
                      />
                      <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                        <span className="rounded-lg bg-slate-950/75 px-2.5 py-1 font-mono text-[11px] font-semibold text-white backdrop-blur-sm">
                          {event.eventCode}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 backdrop-blur-sm ${getCategoryBadgeClass(
                            event.category,
                          )}`}
                        >
                          {getCategoryLabel(event.category)}
                        </span>
                      </div>

                      {(soldOut || lowSeats || started) && (
                        <div className="absolute bottom-3 left-3">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold shadow-sm ${
                              soldOut
                                ? 'bg-rose-600 text-white'
                                : started
                                  ? 'bg-slate-800 text-white'
                                  : 'bg-amber-500 text-slate-950'
                            }`}
                          >
                            {soldOut
                              ? 'Sold Out'
                              : started
                                ? 'Event Started'
                                : 'Filling Fast'}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-5 pb-3">
                      <h3 className="text-lg font-bold leading-snug text-slate-900 group-hover:text-indigo-700">
                        {event.name}
                      </h3>

                      <div className="mt-3 space-y-2 text-sm text-slate-600">
                        <div className="flex items-start gap-2">
                          <Calendar
                            className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500"
                            aria-hidden="true"
                          />
                          <span>{formatDateTime(event.dateTime)}</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <MapPin
                            className="mt-0.5 h-4 w-4 shrink-0 text-purple-500"
                            aria-hidden="true"
                          />
                          <span>{event.venue}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-slate-100 bg-slate-50/40 px-5 pt-3 pb-5">
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <p className="text-xl font-extrabold tracking-tight text-slate-900">
                          {formatCurrency(event.ticketPrice)}
                        </p>
                        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                          per ticket
                        </p>
                      </div>
                      <div className="text-right">
                        <p
                          className={`text-xs font-semibold ${
                            soldOut
                              ? 'text-rose-600'
                              : lowSeats
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          {soldOut ? 'Sold out' : `${event.seatsAvailable} seats left`}
                        </p>
                        <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full rounded-full ${
                              soldOut
                                ? 'bg-rose-500'
                                : lowSeats
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                            }`}
                            style={{ width: seatBarWidth }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setDetailsEvent(event)}
                        className="rounded-xl border border-indigo-200 bg-white px-3 py-2 text-sm font-semibold text-indigo-700 transition-colors hover:bg-indigo-50"
                      >
                        View Details
                      </button>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => setSelectedEvent(event)}
                        className="rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-3 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition-all hover:from-indigo-700 hover:to-purple-700 disabled:cursor-not-allowed disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-500 disabled:shadow-none"
                      >
                        {soldOut ? 'Sold Out' : started ? 'Started' : 'Book Now'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {selectedEvent && (
          <BookingModal
            event={selectedEvent}
            onClose={() => setSelectedEvent(null)}
            onConfirm={handleConfirmBooking}
          />
        )}

        {detailsEvent && (
          <EventDetailsModal
            event={detailsEvent}
            onClose={() => setDetailsEvent(null)}
          />
        )}
      </section>
    </div>
  );
}
