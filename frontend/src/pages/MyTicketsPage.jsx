import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ban,
  Calendar,
  CheckCircle2,
  Download,
  MapPin,
  Sparkles,
  Tag,
  Ticket as TicketIcon,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import QRCodeBadge from '../components/QRCodeBadge';
import api, { extractApiError } from '../services/api';

const TICKET_STATUS_META = {
  VALID: {
    label: 'VALIDE',
    badgeClass: 'bg-emerald-400/20 text-emerald-100 border-emerald-300/40',
  },
  CHECKED_IN: {
    label: 'SCANNÉ (CHECK-IN)',
    badgeClass: 'bg-amber-400/20 text-amber-100 border-amber-300/40',
  },
  CANCELLED: {
    label: 'ANNULÉ',
    badgeClass: 'bg-rose-400/25 text-rose-100 border-rose-300/40',
  },
};

const CATEGORY_LABELS = {
  STANDARD: 'Standard',
  STUDENT: 'Étudiant',
  STAFF: 'Staff',
};

function formatDate(iso) {
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

function formatCategoryInfo(category) {
  if (!category) return null;
  const label = CATEGORY_LABELS[category.name] || category.name;
  const priceLabel = category.price > 0 ? `${category.price.toFixed(2)} €` : 'Gratuit';
  return { label, priceLabel };
}

export default function MyTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/tickets/my-tickets');
      setTickets(res.data);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: extractApiError(err, 'Impossible de charger vos billets.'),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const handleCancel = async (ticketId) => {
    setFeedback(null);
    setCancellingId(ticketId);
    try {
      const res = await api.patch(`/tickets/${ticketId}/cancel`);
      setTickets((prev) => prev.map((t) => (t.id === ticketId ? res.data : t)));
      setFeedback({
        type: 'success',
        message: 'Billet annulé. La place a été libérée.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: extractApiError(err, "Impossible d'annuler ce billet."),
      });
    } finally {
      setCancellingId(null);
    }
  };

  const handleDownloadPdf = async (ticket) => {
    setFeedback(null);
    setDownloadingId(ticket.id);
    try {
      const doc = new jsPDF();
      const statusMeta = TICKET_STATUS_META[ticket.status] || { label: ticket.status };
      const categoryInfo = formatCategoryInfo(ticket.category);
      const title = ticket.event?.title || `Événement #${ticket.event_id}`;

      // En-tête Festival Sunset & Violet Royal
      doc.setFillColor(30, 27, 75); // #1E1B4B
      doc.rect(0, 0, 210, 34, 'F');
      doc.setFillColor(244, 63, 94); // #F43F5E
      doc.rect(0, 34, 210, 3, 'F');
      doc.setFillColor(245, 158, 11); // #F59E0B
      doc.rect(145, 34, 65, 3, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(22);
      doc.text('EventCheck', 15, 21);
      doc.setFontSize(11);
      doc.setTextColor(253, 230, 138);
      doc.text('Billet électronique', 195, 21, { align: 'right' });

      // Titre et détails
      doc.setTextColor(30, 27, 75);
      doc.setFontSize(18);
      doc.text(title, 15, 54, { maxWidth: 180 });

      doc.setFontSize(12);
      doc.setTextColor(71, 85, 105);
      let y = 70;
      if (categoryInfo) {
        doc.text(`Catégorie : ${categoryInfo.label} (${categoryInfo.priceLabel})`, 15, y);
        y += 10;
      }
      if (ticket.event?.event_date) {
        doc.text(`Date : ${formatDate(ticket.event.event_date)}`, 15, y);
        y += 10;
      }
      if (ticket.event?.location || ticket.event?.city) {
        doc.text(`Lieu : ${ticket.event.location}, ${ticket.event.city}`, 15, y);
        y += 10;
      }
      doc.text(`Réservé le : ${formatDate(ticket.purchased_at)}`, 15, y);
      y += 10;
      doc.text(`Statut : ${statusMeta.label}`, 15, y);
      y += 10;
      doc.text(`ID Billet : #${ticket.id}`, 15, y);

      // Ligne de séparation pointillée
      doc.setDrawColor(112, 26, 117); // #701A75
      doc.setLineDashPattern([2, 2], 0);
      doc.line(15, y + 10, 195, y + 10);
      doc.setLineDashPattern([], 0);

      // QR Code
      const qrDataUrl = await QRCode.toDataURL(ticket.qr_code_token, {
        width: 320,
        margin: 2,
      });
      doc.addImage(qrDataUrl, 'PNG', 65, y + 18, 80, 80);

      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139);
      doc.text(`Code : ${ticket.qr_code_token}`, 105, y + 108, { align: 'center' });
      doc.text(
        "Présentez ce QR Code à l'entrée (valable même sans connexion internet).",
        105,
        y + 118,
        { align: 'center' }
      );

      doc.save(`billet-${ticket.id}.pdf`);
    } catch {
      setFeedback({
        type: 'error',
        message: 'Impossible de générer le PDF pour ce billet.',
      });
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* En-tête moderne */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#1E1B4B] via-[#701A75] to-[#F43F5E] p-7 text-white shadow-xl">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#F59E0B]/30 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-[#FDE68A]" />
              <span>Pass électroniques</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight">Mes billets</h1>
            <p className="mt-1.5 text-sm text-white/80">
              Présentez votre QR Code à l&apos;entrée ou téléchargez votre billet en PDF pour y
              accéder hors ligne.
            </p>
          </div>
          <Link
            to="/"
            className="rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/25 backdrop-blur-sm transition hover:bg-white/25"
          >
            Parcourir le catalogue
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-medium shadow-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
          <span>{feedback.message}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-5">
          {[1, 2].map((idx) => (
            <div
              key={idx}
              className="h-48 animate-pulse rounded-3xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : tickets.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#701A75]/30 bg-white p-12 text-center shadow-sm">
          <TicketIcon className="mx-auto h-12 w-12 text-[#701A75]/60" />
          <p className="mt-4 text-base font-semibold text-[#1E1B4B]">
            Vous n&apos;avez pas encore réservé de billet.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex rounded-xl bg-[#F59E0B] px-5 py-2.5 text-sm font-bold text-[#1E1B4B] shadow-md transition hover:bg-amber-400"
          >
            Découvrir les événements
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {tickets.map((ticket) => {
            const statusMeta = TICKET_STATUS_META[ticket.status] || {
              label: ticket.status,
              badgeClass: 'bg-white/20 text-white border-white/30',
            };
            const categoryInfo = formatCategoryInfo(ticket.category);
            const isInactive = ticket.status !== 'VALID';

            return (
              <div
                key={ticket.id}
                className="group relative flex flex-col overflow-hidden rounded-3xl bg-white shadow-lg ring-1 ring-slate-200/80 transition duration-200 hover:-translate-y-0.5 hover:shadow-xl sm:flex-row"
              >
                {/* Partie gauche : infos du pass */}
                <div className="flex flex-1 flex-col justify-between">
                  <div className="bg-gradient-to-r from-[#1E1B4B] to-[#701A75] px-6 py-4 text-white">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-3 py-0.5 text-xs font-bold tracking-wide backdrop-blur-sm ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                        {categoryInfo && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur-sm">
                            <Tag className="h-3 w-3 text-[#FDE68A]" />
                            {categoryInfo.label} · {categoryInfo.priceLabel}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-medium text-white/75">
                        Pass #{ticket.id}
                      </span>
                    </div>
                    <h2 className="mt-2.5 text-xl font-bold tracking-tight">
                      {ticket.event?.title || `Événement #${ticket.event_id}`}
                    </h2>
                  </div>

                  <div className="space-y-4 p-6">
                    {ticket.event && (
                      <div className="grid gap-2.5 text-sm text-slate-600 sm:grid-cols-2">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 shrink-0 text-[#F43F5E]" />
                          <span className="font-medium text-[#1E1B4B]">
                            {formatDate(ticket.event.event_date)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 shrink-0 text-[#701A75]" />
                          <span>
                            {ticket.event.location}, {ticket.event.city}
                          </span>
                        </div>
                      </div>
                    )}

                    <p className="text-xs text-slate-400">
                      Réservé le {formatDate(ticket.purchased_at)}
                    </p>

                    {ticket.checked_in_at && (
                      <p className="text-xs font-semibold text-[#701A75]">
                        Validé à l&apos;entrée le {formatDate(ticket.checked_in_at)}
                      </p>
                    )}

                    {ticket.status === 'VALID' && (
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          disabled={downloadingId === ticket.id}
                          onClick={() => handleDownloadPdf(ticket)}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#1E1B4B] shadow-sm transition hover:bg-amber-400 disabled:opacity-60"
                        >
                          <Download className="h-4 w-4" />
                          {downloadingId === ticket.id
                            ? 'Génération…'
                            : 'Télécharger en PDF'}
                        </button>

                        <button
                          type="button"
                          disabled={cancellingId === ticket.id}
                          onClick={() => handleCancel(ticket.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#F43F5E] transition hover:bg-rose-50 disabled:opacity-60"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          {cancellingId === ticket.id ? 'Annulation…' : 'Annuler ce billet'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Ligne de découpe pointillée + encoches */}
                <div className="relative flex items-center justify-center sm:w-0">
                  <div className="h-px w-full border-t-2 border-dashed border-slate-200 sm:h-full sm:w-px sm:border-l-2 sm:border-t-0" />
                  <div className="hidden h-6 w-6 rounded-full bg-slate-50 shadow-inner sm:absolute sm:-top-3 sm:block" />
                  <div className="hidden h-6 w-6 rounded-full bg-slate-50 shadow-inner sm:absolute sm:-bottom-3 sm:block" />
                </div>

                {/* Partie droite : souche QR Code */}
                <div className="flex flex-col items-center justify-center bg-[#FFFBEB]/60 p-6 sm:w-56">
                  <QRCodeBadge token={ticket.qr_code_token} disabled={isInactive} />
                  <span className="mt-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#1E1B4B]/60">
                    Scan à l&apos;entrée
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}