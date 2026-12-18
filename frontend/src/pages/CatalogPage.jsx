import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Calendar, CheckCircle2, MapPin, Search, Sparkles, Ticket, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { extractApiError } from '../services/api';
import EventWeather from "../components/EventWeather";

const CATEGORY_LABELS = {
  STANDARD: 'Standard',
  STUDENT: 'Étudiant',
  STAFF: 'Staff',
};

function formatEventDate(isoDate) {
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(isoDate));
}

function getDateBadge(isoDate) {
  const date = new Date(isoDate);
  const day = new Intl.DateTimeFormat('fr-FR', { day: '2-digit' }).format(date);
  const month = new Intl.DateTimeFormat('fr-FR', { month: 'short' })
    .format(date)
    .replace('.', '')
    .toUpperCase();
  return { day, month };
}

function formatPriceLabel(ev) {
  const categories = ev.categories || [];
  if (categories.length === 0) {
    return ev.price > 0 ? `${ev.price.toFixed(2)} €` : 'Gratuit';
  }
  const minPrice = Math.min(...categories.map((c) => c.price));
  const maxPrice = Math.max(...categories.map((c) => c.price));
  if (minPrice === maxPrice) {
    return minPrice > 0 ? `${minPrice.toFixed(2)} €` : 'Gratuit';
  }
  return minPrice > 0 ? `Dès ${minPrice.toFixed(2)} €` : 'Dès 0.00 €';
}

export default function CatalogPage() {
  const { isAuthenticated, role } = useAuth();
  const navigate = useNavigate();

  const [events, setEvents] = useState([]);
  const [selectedCategories, setSelectedCategories] = useState({});
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [bookingId, setBookingId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const fetchPublishedEvents = useCallback(async (searchValue, cityValue) => {
    setLoading(true);
    try {
      const params = { status: 'PUBLISHED' };
      if (searchValue.trim()) params.search = searchValue.trim();
      if (cityValue.trim()) params.city = cityValue.trim();
      const res = await api.get('/events/', { params });
      setEvents(res.data);

      setSelectedCategories((prev) => {
        const next = { ...prev };
        for (const ev of res.data) {
          const cats = ev.categories || [];
          if (cats.length > 0 && !cats.some((c) => c.id === next[ev.id])) {
            const firstAvailable = cats.find((c) => c.available_seats > 0) || cats[0];
            next[ev.id] = firstAvailable.id;
          }
        }
        return next;
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: extractApiError(err, 'Impossible de charger le catalogue.'),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchPublishedEvents(search, cityFilter);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [search, cityFilter, fetchPublishedEvents]);

  const availableCities = useMemo(() => {
    const cities = new Set(events.map((ev) => ev.city).filter(Boolean));
    return Array.from(cities).sort((a, b) => a.localeCompare(b));
  }, [events]);

  const handleBook = async (ev) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    const categories = ev.categories || [];
    const selectedCategoryId = categories.length > 0 ? selectedCategories[ev.id] : null;

    setFeedback(null);
    setBookingId(ev.id);
    try {
      const payload = selectedCategoryId ? { category_id: selectedCategoryId } : undefined;
      const res = await api.post(`/tickets/book/${ev.id}`, payload);

      setEvents((prev) =>
        prev.map((item) => {
          if (item.id !== ev.id) return item;
          return {
            ...item,
            available_seats: Math.max(0, item.available_seats - 1),
            categories: (item.categories || []).map((cat) =>
              cat.id === selectedCategoryId
                ? { ...cat, available_seats: Math.max(0, cat.available_seats - 1) }
                : cat
            ),
          };
        })
      );

      const catName = res.data.category?.name
        ? ` (${CATEGORY_LABELS[res.data.category.name] || res.data.category.name})`
        : '';

      setFeedback({
        type: 'success',
        message: `Billet${catName} réservé avec succès ! Token QR : ${res.data.qr_code_token}`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: extractApiError(err, 'Échec de la réservation.'),
      });
    } finally {
      setBookingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Section Festival Sunset & Violet Royal */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1E1B4B] via-[#701A75] to-[#F43F5E] p-7 text-white shadow-xl sm:p-10">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#F59E0B]/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-[#F43F5E]/30 blur-3xl" />

        <div className="relative">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-[#FDE68A]" />
            <span>Billetterie instantanée</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Découvrez les prochains événements
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm text-white/85 sm:text-base">
            Réservez votre place en un clic et recevez immédiatement votre billet avec QR Code unique
            vérifiable à l&apos;entrée.
          </p>

          <div className="mt-7 grid gap-3 rounded-2xl bg-white/10 p-2 backdrop-blur-md ring-1 ring-white/20 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#701A75]/60" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un événement, un lieu ou un thème…"
                className="w-full rounded-xl border-0 bg-white py-3 pl-10 pr-4 text-sm font-medium text-[#1E1B4B] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
              />
            </div>

            <input
              type="text"
              list="cities-list"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              placeholder="Filtrer par ville (ex: Paris)"
              className="w-full rounded-xl border-0 bg-white px-4 py-3 text-sm font-medium text-[#1E1B4B] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
            />
            <datalist id="cities-list">
              {availableCities.map((city) => (
                <option key={city} value={city} />
              ))}
            </datalist>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            <span>{feedback.message}</span>
          </div>
          {feedback.type === 'success' && role === 'PARTICIPANT' && (
            <Link
              to="/my-tickets"
              className="font-bold text-emerald-900 underline underline-offset-2"
            >
              Voir mes billets
            </Link>
          )}
        </div>
      )}

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-72 animate-pulse rounded-3xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#701A75]/30 bg-white p-12 text-center shadow-sm">
          <p className="text-base font-semibold text-[#1E1B4B]">
            Aucun événement publié ne correspond à votre recherche.
          </p>
          {(search || cityFilter) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCityFilter('');
              }}
              className="mt-4 inline-flex rounded-xl bg-[#F59E0B] px-4 py-2 text-sm font-bold text-[#1E1B4B] transition hover:bg-amber-400"
            >
              Réinitialiser les filtres
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => {
            const categories = ev.categories || [];
            const selectedCatId = selectedCategories[ev.id];
            const selectedCat = categories.find((c) => c.id === selectedCatId) || null;
            const isEventSoldOut = ev.available_seats <= 0;
            const isSelectedCatSoldOut = selectedCat ? selectedCat.available_seats <= 0 : false;
            const isBookDisabled = isEventSoldOut || isSelectedCatSoldOut || bookingId === ev.id;
            const canBook = !isAuthenticated || role === 'PARTICIPANT';
            const { day, month } = getDateBadge(ev.event_date);

            return (
              <article
                key={ev.id}
                className="group flex flex-col justify-between overflow-hidden rounded-3xl bg-white shadow-md ring-1 ring-slate-200/80 transition duration-200 hover:-translate-y-1 hover:shadow-xl"
              >
                <div>
                  {/* Bandeau visuel supérieur */}
                  <div className="relative h-24 bg-gradient-to-r from-[#1E1B4B] via-[#701A75] to-[#F43F5E] p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex flex-col items-center justify-center rounded-2xl bg-white/95 px-3 py-1.5 text-center shadow-md">
                        <span className="text-lg font-extrabold leading-none text-[#1E1B4B]">
                          {day}
                        </span>
                        <span className="mt-0.5 text-[10px] font-bold tracking-wider text-[#F43F5E]">
                          {month}
                        </span>
                      </div>

                      <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold text-white backdrop-blur-sm ring-1 ring-white/25">
                        {formatPriceLabel(ev)}
                      </span>
                    </div>
                  </div>

                  <div className="p-5">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-full bg-[#701A75]/10 px-2.5 py-0.5 text-xs font-bold text-[#701A75]">
                        {ev.city}
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          isEventSoldOut ? 'text-[#F43F5E]' : 'text-emerald-600'
                        }`}
                      >
                        {isEventSoldOut ? 'Complet' : `${ev.available_seats} places`}
                      </span>
                    </div>

                    <h2 className="text-lg font-bold tracking-tight text-[#1E1B4B] transition group-hover:text-[#701A75]">
                      {ev.title}
                    </h2>
                    <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{ev.description}</p>

                    <dl className="mt-4 space-y-2 text-xs text-slate-500">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 shrink-0 text-[#F43F5E]" />
                        <dd className="font-medium text-[#1E1B4B]/80">
                          {formatEventDate(ev.event_date)}
                        </dd>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 shrink-0 text-[#701A75]" />
                        <dd>
                          {ev.location}, {ev.city}
                        </dd>
                      </div>
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 shrink-0 text-[#F59E0B]" />
                        <dd>
                          <span
                            className={`font-bold ${
                              isEventSoldOut ? 'text-[#F43F5E]' : 'text-emerald-700'
                            }`}
                          >
                            {ev.available_seats}
                          </span>{' '}
                          / {ev.capacity} places restantes
                        </dd>
                      </div>
                    </dl>
                    <EventWeather eventId={ev.id} />

                    {categories.length > 0 && (
                      <div className="mt-4 space-y-1.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Choisir une catégorie
                        </p>
                        <div className="space-y-1.5">
                          {categories.map((cat) => {
                            const isSelected = cat.id === selectedCatId;
                            const isCatSoldOut = cat.available_seats <= 0;
                            return (
                              <button
                                key={cat.id}
                                type="button"
                                disabled={isCatSoldOut}
                                onClick={() =>
                                  setSelectedCategories((prev) => ({
                                    ...prev,
                                    [ev.id]: cat.id,
                                  }))
                                }
                                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                                  isCatSoldOut
                                    ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
                                    : isSelected
                                      ? 'border-[#701A75] bg-[#701A75]/5 font-semibold text-[#1E1B4B] ring-1 ring-[#701A75]'
                                      : 'border-slate-200 bg-white text-slate-700 hover:border-[#701A75]/40'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <span className="font-bold">
                                    {CATEGORY_LABELS[cat.name] || cat.name}
                                  </span>
                                  <span className="text-[11px] text-slate-500">
                                    {isCatSoldOut
                                      ? 'Complet'
                                      : `${cat.available_seats}/${cat.quota} rest.`}
                                  </span>
                                </div>
                                <span className="font-bold text-[#701A75]">
                                  {cat.price > 0 ? `${cat.price.toFixed(2)} €` : 'Gratuit'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4">
                  {canBook ? (
                    <button
                      type="button"
                      disabled={isBookDisabled}
                      onClick={() => handleBook(ev)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-[#1E1B4B] shadow-sm transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
                    >
                      <Ticket className="h-4 w-4" />
                      {isEventSoldOut
                        ? 'Complet'
                        : isSelectedCatSoldOut
                          ? 'Catégorie complète'
                          : bookingId === ev.id
                            ? 'Réservation…'
                            : isAuthenticated
                              ? selectedCat
                                ? `Réserver — ${CATEGORY_LABELS[selectedCat.name] || selectedCat.name}`
                                : 'Réserver un billet'
                              : 'Se connecter pour réserver'}
                    </button>
                  ) : (
                    <p className="text-center text-xs font-medium text-slate-500">
                      Connecté en tant que {role} (réservation réservée aux participants)
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}