import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertTriangle,
  Calendar,
  Camera,
  CheckCircle2,
  MapPin,
  PlusCircle,
  QrCode,
  ScanLine,
  Sparkles,
  Tag,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { extractApiError } from '../services/api';

const EVENT_STATUS_STYLES = {
  DRAFT: 'border-slate-200 bg-slate-100 text-slate-700',
  PUBLISHED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  COMPLETED: 'border-[#701A75]/25 bg-[#701A75]/10 text-[#701A75]',
  CANCELLED: 'border-[#F43F5E]/30 bg-rose-50 text-[#F43F5E]',
};

const CATEGORY_LABELS = {
  STANDARD: 'Standard',
  STUDENT: 'Étudiant',
  STAFF: 'Staff',
};

const INITIAL_FORM = {
  title: '',
  description: '',
  location: '',
  city: '',
  event_date: '',
  capacity: 50,
  price: 0,
};

const INITIAL_CATEGORIES = [
  { name: 'STANDARD', enabled: true, quota: 30, price: 20 },
  { name: 'STUDENT', enabled: true, quota: 15, price: 10 },
  { name: 'STAFF', enabled: true, quota: 5, price: 0 },
];

function formatDate(iso) {
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export default function DashboardPage() {
  const { user, role } = useAuth();

  const [events, setEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [eventError, setEventError] = useState('');

  const [form, setForm] = useState(INITIAL_FORM);
  const [useCategories, setUseCategories] = useState(false);
  const [categories, setCategories] = useState(INITIAL_CATEGORIES);
  const [creating, setCreating] = useState(false);
  const [createMessage, setCreateMessage] = useState('');

  const [qrToken, setQrToken] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const scannerRef = useRef(null);
  const scanLockRef = useRef(false);

  const loadManagedEvents = useCallback(async () => {
    if (!user?.id) return;
    setLoadingEvents(true);
    setEventError('');
    try {
      const params = role === 'ADMIN' ? {} : { organizer_id: user.id };
      const res = await api.get('/events/', { params });
      setEvents(res.data);
    } catch (err) {
      setEventError(extractApiError(err, 'Impossible de charger vos événements.'));
    } finally {
      setLoadingEvents(false);
    }
  }, [user?.id, role]);

  useEffect(() => {
    loadManagedEvents();
  }, [loadManagedEvents]);

  const activeCategories = categories.filter((c) => c.enabled);
  const totalCategoryQuota = activeCategories.reduce(
    (sum, c) => sum + (Number(c.quota) || 0),
    0
  );
  const capacityValue = Number(form.capacity) || 0;
  const quotaMismatch = useCategories && totalCategoryQuota !== capacityValue;

  const updateCategoryField = (name, field, value) => {
    setCategories((prev) =>
      prev.map((cat) => (cat.name === name ? { ...cat, [field]: value } : cat))
    );
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    setEventError('');
    setCreateMessage('');

    if (useCategories) {
      if (activeCategories.length === 0) {
        setEventError('Activez au moins une catégorie de billet.');
        return;
      }
      if (activeCategories.some((c) => Number(c.quota) <= 0)) {
        setEventError('Chaque catégorie activée doit avoir un quota strictement positif.');
        return;
      }
      if (totalCategoryQuota !== capacityValue) {
        setEventError(
          `La somme des quotas (${totalCategoryQuota}) doit être égale à la capacité totale (${capacityValue}).`
        );
        return;
      }
    }

    setCreating(true);
    try {
      const payload = {
        ...form,
        capacity: capacityValue,
        price: Number(form.price),
        event_date: new Date(form.event_date).toISOString(),
        categories: useCategories
          ? activeCategories.map((c) => ({
              name: c.name,
              quota: Number(c.quota),
              price: Number(c.price),
            }))
          : [],
      };
      const res = await api.post('/events/', payload);
      setEvents((prev) => [res.data, ...prev]);
      setForm(INITIAL_FORM);
      setCategories(INITIAL_CATEGORIES);
      setUseCategories(false);
      setCreateMessage(`Événement « ${res.data.title} » créé en brouillon (DRAFT).`);
    } catch (err) {
      setEventError(extractApiError(err, "Erreur lors de la création de l'événement."));
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (eventId, nextStatus) => {
    setEventError('');
    try {
      const res = await api.patch(`/events/${eventId}/status`, { status: nextStatus });
      setEvents((prev) => prev.map((ev) => (ev.id === eventId ? res.data : ev)));
    } catch (err) {
      setEventError(extractApiError(err, 'Impossible de modifier le statut.'));
    }
  };

  const submitCheckIn = useCallback(async (tokenValue, { clearInputOnSuccess = true } = {}) => {
    const cleaned = tokenValue.trim();
    if (!cleaned) return;
    setScanning(true);
    setScanResult(null);
    try {
      const res = await api.post('/tickets/check-in', { qr_code_token: cleaned });
      setScanResult({
        status: 'success',
        title: 'Accès autorisé — Check-in validé',
        message: res.data.message,
        holder: res.data.holder,
        ticket: res.data.ticket,
      });
      if (clearInputOnSuccess) {
        setQrToken('');
      }
    } catch (err) {
      const httpCode = err?.response?.status;
      const detail = extractApiError(err, 'Billet invalide.');
      setScanResult({
        status: 'error',
        httpCode,
        title:
          httpCode === 409
            ? 'Accès refusé — Billet déjà scanné'
            : 'Accès refusé — Billet invalide',
        message: detail,
      });
    } finally {
      setScanning(false);
    }
  }, []);

  const handleCheckIn = async (e) => {
    e.preventDefault();
    await submitCheckIn(qrToken, { clearInputOnSuccess: true });
  };

  useEffect(() => {
    if (!cameraOpen) return undefined;

    let cancelled = false;
    scanLockRef.current = false;
    setCameraError('');
    setCameraStarting(true);

    const readerId = 'qr-camera-reader';
    const html5QrCode = new Html5Qrcode(readerId);
    scannerRef.current = html5QrCode;

    const stopSafely = async () => {
      try {
        if (html5QrCode.isScanning) {
          await html5QrCode.stop();
        }
      } catch {
        // Ignore stop errors if stream already closed.
      }
      try {
        html5QrCode.clear();
      } catch {
        // Ignore clear errors if DOM node already unmounted.
      }
      if (scannerRef.current === html5QrCode) {
        scannerRef.current = null;
      }
    };

    const onScanSuccess = async (decodedText) => {
      const token = decodedText.trim();
      if (!token || scanLockRef.current || cancelled) return;
      scanLockRef.current = true;
      setQrToken(token);
      await stopSafely();
      if (!cancelled) {
        setCameraOpen(false);
        await submitCheckIn(token, { clearInputOnSuccess: false });
      }
    };

    const startCamera = async () => {
      const scanConfig = { fps: 10, qrbox: { width: 240, height: 240 } };
      try {
        await html5QrCode.start({ facingMode: 'environment' }, scanConfig, onScanSuccess, () => {});
      } catch (primaryErr) {
        if (cancelled) return;
        try {
          const cameras = await Html5Qrcode.getCameras();
          if (!cameras || cameras.length === 0) {
            throw primaryErr;
          }
          await html5QrCode.start(cameras[0].id, scanConfig, onScanSuccess, () => {});
        } catch (fallbackErr) {
          if (!cancelled) {
            setCameraError(
              fallbackErr?.message ||
                "Impossible d'accéder à la caméra. Vérifiez les permissions du navigateur ou utilisez la saisie manuelle."
            );
          }
        }
      } finally {
        if (!cancelled) {
          setCameraStarting(false);
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopSafely();
    };
  }, [cameraOpen, submitCheckIn]);

  return (
    <div className="space-y-8">
      {/* En-tête Festival Sunset & Violet Royal */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#1E1B4B] via-[#701A75] to-[#F43F5E] p-7 text-white shadow-xl sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#F59E0B]/30 blur-3xl" />
        <div className="relative">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-[#FDE68A]" />
            <span>Gestion &amp; Contrôle</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            Espace Organisateur &amp; Check-in
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-white/85">
            Créez vos événements, gérez leur cycle de vie et contrôlez les billets QR Code à
            l&apos;entrée.
          </p>
        </div>
      </div>

      {/* Section Contrôle d'accès / Check-in QR Code */}
      <section className="rounded-3xl bg-white p-6 shadow-lg ring-1 ring-slate-200/80">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1E1B4B] to-[#701A75] text-white shadow-md">
            <ScanLine className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-[#1E1B4B]">
              Scanner Check-in (Contrôle d&apos;accès)
            </h2>
            <p className="text-xs text-slate-500">
              Scannez un QR Code avec la caméra ou saisissez le token UUID du billet.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setCameraOpen((prev) => !prev)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm transition ${
              cameraOpen
                ? 'border border-slate-300 bg-slate-100 text-[#1E1B4B] hover:bg-slate-200'
                : 'bg-[#1E1B4B] text-white hover:bg-[#701A75]'
            }`}
          >
            {cameraOpen ? <X className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
            {cameraOpen ? 'Fermer la caméra' : 'Scanner avec la caméra'}
          </button>
          <span className="text-xs text-slate-500">
            Ou utilisez la saisie manuelle ci-dessous en secours.
          </span>
        </div>

        {cameraOpen && (
          <div className="mt-4 overflow-hidden rounded-2xl border border-[#701A75]/20 bg-[#1E1B4B]/5 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1E1B4B]">
                <Camera className="h-4 w-4 text-[#701A75]" />
                <span>Lecture QR Code en direct</span>
              </div>
              <button
                type="button"
                onClick={() => setCameraOpen(false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#1E1B4B] hover:bg-slate-100"
              >
                <X className="h-3.5 w-3.5" />
                Fermer la caméra
              </button>
            </div>

            {cameraStarting && !cameraError && (
              <p className="mb-2 text-xs text-slate-600">Activation de la caméra en cours…</p>
            )}

            {cameraError ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {cameraError}
              </div>
            ) : (
              <div
                id="qr-camera-reader"
                className="mx-auto w-full max-w-sm overflow-hidden rounded-2xl border border-slate-300 bg-black"
              />
            )}
          </div>
        )}

        <form onSubmit={handleCheckIn} className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <QrCode className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#701A75]/60" />
            <input
              type="text"
              required
              value={qrToken}
              onChange={(e) => setQrToken(e.target.value)}
              placeholder="Ex: 550e8400-e29b-41d4-a716-446655440000"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-4 font-mono text-sm text-[#1E1B4B] transition focus:border-[#701A75] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#701A75]/20"
            />
          </div>
          <button
            type="submit"
            disabled={scanning}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-sm font-bold text-[#1E1B4B] shadow-md transition hover:bg-amber-400 disabled:opacity-60"
          >
            <ScanLine className="h-4 w-4" />
            {scanning ? 'Vérification…' : 'Valider le billet'}
          </button>
        </form>

        {scanResult && (
          <div
            role="alert"
            className={`mt-4 rounded-2xl border-2 p-4 ${
              scanResult.status === 'success'
                ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                : 'border-[#F43F5E] bg-rose-50 text-rose-950'
            }`}
          >
            <div className="flex items-start gap-3">
              {scanResult.status === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-[#F43F5E]" />
              )}
              <div className="space-y-1">
                <h3 className="text-base font-bold">{scanResult.title}</h3>
                <p className="text-sm">{scanResult.message}</p>
                {scanResult.holder && (
                  <p className="text-xs font-semibold text-emerald-800">
                    Participant : {scanResult.holder.full_name} ({scanResult.holder.email}) —{' '}
                    {scanResult.ticket?.event?.title}
                    {scanResult.ticket?.category
                      ? ` · ${CATEGORY_LABELS[scanResult.ticket.category.name] || scanResult.ticket.category.name}`
                      : ''}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      <div className="grid gap-8 lg:grid-cols-5">
        {/* Formulaire création d'événement */}
        <section className="rounded-3xl bg-white p-6 shadow-lg ring-1 ring-slate-200/80 lg:col-span-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#701A75]/10 text-[#701A75]">
              <PlusCircle className="h-5 w-5" />
            </span>
            <h2 className="text-lg font-bold text-[#1E1B4B]">Créer un événement</h2>
          </div>

          {createMessage && (
            <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
              {createMessage}
            </div>
          )}

          {eventError && (
            <div className="mt-4 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{eventError}</span>
            </div>
          )}

          <form onSubmit={handleCreateEvent} className="mt-5 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1E1B4B]">Titre</label>
              <input
                type="text"
                required
                minLength={3}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Conférence Tech Paris"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-[#1E1B4B] transition focus:border-[#701A75] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#701A75]/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1E1B4B]">Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Programme et informations pratiques…"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-[#1E1B4B] transition focus:border-[#701A75] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#701A75]/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1E1B4B]">Lieu</label>
                <input
                  type="text"
                  required
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Station F"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-[#1E1B4B] transition focus:border-[#701A75] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#701A75]/20"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1E1B4B]">Ville</label>
                <input
                  type="text"
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Paris"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-[#1E1B4B] transition focus:border-[#701A75] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#701A75]/20"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1E1B4B]">
                Date et heure
              </label>
              <input
                type="datetime-local"
                required
                value={form.event_date}
                onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-[#1E1B4B] transition focus:border-[#701A75] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#701A75]/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1E1B4B]">
                  Capacité totale
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={form.capacity}
                  onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-[#1E1B4B] transition focus:border-[#701A75] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#701A75]/20"
                />
              </div>
              {!useCategories && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1E1B4B]">Prix (€)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="0.01"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-[#1E1B4B] transition focus:border-[#701A75] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#701A75]/20"
                  />
                </div>
              )}
            </div>

            {/* Configuration des catégories de billets */}
            <div className="rounded-2xl border border-[#701A75]/15 bg-[#701A75]/[0.03] p-3.5">
              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-bold text-[#1E1B4B]">
                <span className="inline-flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-[#701A75]" />
                  Activer les catégories de billets
                </span>
                <input
                  type="checkbox"
                  checked={useCategories}
                  onChange={(e) => setUseCategories(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#701A75] focus:ring-[#701A75]"
                />
              </label>

              {useCategories && (
                <div className="mt-3 space-y-2.5">
                  {categories.map((cat) => (
                    <div
                      key={cat.name}
                      className={`rounded-xl border p-2.5 transition ${
                        cat.enabled
                          ? 'border-[#701A75]/25 bg-white'
                          : 'border-slate-200 bg-slate-50/70 opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[#1E1B4B]">
                          <input
                            type="checkbox"
                            checked={cat.enabled}
                            onChange={(e) =>
                              updateCategoryField(cat.name, 'enabled', e.target.checked)
                            }
                            className="h-3.5 w-3.5 rounded border-slate-300 text-[#701A75] focus:ring-[#701A75]"
                          />
                          {CATEGORY_LABELS[cat.name]}
                        </label>
                      </div>

                      {cat.enabled && (
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          <div>
                            <label className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                              Quota
                            </label>
                            <input
                              type="number"
                              min={1}
                              required
                              value={cat.quota}
                              onChange={(e) =>
                                updateCategoryField(cat.name, 'quota', e.target.value)
                              }
                              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2 py-1 text-xs text-[#1E1B4B] focus:border-[#701A75] focus:bg-white focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                              Prix (€)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              required
                              value={cat.price}
                              onChange={(e) =>
                                updateCategoryField(cat.name, 'price', e.target.value)
                              }
                              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2 py-1 text-xs text-[#1E1B4B] focus:border-[#701A75] focus:bg-white focus:outline-none"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  ))}

                  <p
                    className={`text-[11px] font-semibold ${
                      quotaMismatch ? 'text-[#F43F5E]' : 'text-emerald-700'
                    }`}
                  >
                    Total quotas : {totalCategoryQuota} / {capacityValue}
                    {quotaMismatch && ' (doit correspondre à la capacité)'}
                  </p>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={creating || quotaMismatch}
              className="mt-1 w-full rounded-xl bg-gradient-to-r from-[#1E1B4B] to-[#701A75] px-4 py-3 text-sm font-bold text-white shadow-md transition hover:opacity-95 disabled:opacity-60"
            >
              {creating ? 'Création…' : 'Créer en brouillon (DRAFT)'}
            </button>
          </form>
        </section>

        {/* Liste des événements gérés */}
        <section className="space-y-4 lg:col-span-3">
          <h2 className="text-lg font-bold text-[#1E1B4B]">
            {role === 'ADMIN' ? 'Tous les événements' : 'Mes événements'} ({events.length})
          </h2>

          {loadingEvents ? (
            <div className="h-48 animate-pulse rounded-3xl border border-slate-200 bg-white" />
          ) : events.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#701A75]/30 bg-white p-10 text-center text-sm font-medium text-slate-500 shadow-sm">
              Aucun événement créé pour le moment.
            </div>
          ) : (
            <div className="space-y-4">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-3xl bg-white p-5 shadow-md ring-1 ring-slate-200/80 transition hover:shadow-lg"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${
                          EVENT_STATUS_STYLES[ev.status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {ev.status}
                      </span>
                      <h3 className="mt-2 text-base font-bold text-[#1E1B4B]">{ev.title}</h3>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {ev.status === 'DRAFT' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(ev.id, 'PUBLISHED')}
                          className="rounded-xl bg-[#F59E0B] px-3.5 py-1.5 text-xs font-bold text-[#1E1B4B] shadow-sm transition hover:bg-amber-400"
                        >
                          Publier
                        </button>
                      )}
                      {ev.status === 'PUBLISHED' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(ev.id, 'COMPLETED')}
                          className="rounded-xl bg-[#701A75] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#581c87]"
                        >
                          Terminer
                        </button>
                      )}
                      {(ev.status === 'DRAFT' || ev.status === 'PUBLISHED') && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(ev.id, 'CANCELLED')}
                          className="rounded-xl border border-[#F43F5E]/30 bg-rose-50 px-3.5 py-1.5 text-xs font-bold text-[#F43F5E] transition hover:bg-rose-100"
                        >
                          Annuler
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3.5 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#F43F5E]" />
                      {formatDate(ev.event_date)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#701A75]" />
                      {ev.location}, {ev.city}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-[#F59E0B]" />
                      {ev.available_seats} / {ev.capacity} places restantes
                    </span>
                  </div>

                  {ev.categories && ev.categories.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {ev.categories.map((cat) => (
                        <span
                          key={cat.id}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#701A75]/20 bg-[#701A75]/5 px-2.5 py-1 text-[11px] font-semibold text-[#1E1B4B]"
                        >
                          <Tag className="h-3 w-3 text-[#701A75]" />
                          {CATEGORY_LABELS[cat.name] || cat.name} ·{' '}
                          {cat.available_seats}/{cat.quota} rest. ·{' '}
                          {cat.price > 0 ? `${cat.price.toFixed(2)} €` : 'Gratuit'}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}