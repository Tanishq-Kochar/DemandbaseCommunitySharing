import { useState, useEffect } from 'react';
import { X, Calendar, HandHeart, MapPin, AlertCircle, Star } from 'lucide-react';
import { api } from '../api';

function todayIso() {
  return new Date().toISOString().split('T')[0];
}

function addDaysIso(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export default function BorrowRequestModal({
  item,
  onClose,
  onRequestCreated,
  onError,
}) {
  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState(addDaysIso(2));
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (item) {
      setStartDate(todayIso());
      setEndDate(addDaysIso(2));
      setNote('');
      setError('');
    }
  }, [item]);

  if (!item) return null;

  const isDateRangeInvalid = Boolean(startDate && endDate && endDate < startDate);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!startDate || !endDate) {
      const msg = 'Please select both a start date and a return date.';
      setError(msg);
      onError?.(msg);
      return;
    }

    if (endDate < startDate) {
      const msg = 'Return date must be on or after the start date.';
      setError(msg);
      onError?.(msg);
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.createRequest({
        item_id: item.id,
        start_date: startDate,
        end_date: endDate,
        note: note.trim(),
      });
      onRequestCreated(created);
      onClose();
    } catch (err) {
      const msg = err.message || 'Failed to submit borrow request.';
      setError(msg);
      onError?.(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <HandHeart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Request to Borrow</h2>
              <p className="text-xs text-slate-500">Send a borrow request to {item.owner_name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
          {/* Item Summary */}
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="text-sm font-bold text-slate-900">{item.title}</div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200/70 text-amber-800 text-[11px] font-bold shrink-0">
                <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                {Number(item.owner_trust_score ?? item.trust_score ?? 5).toFixed(1)}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
              <span>Owner: {item.owner_name}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-0.5">
                <MapPin className="w-3 h-3" />
                {item.owner_block || item.block_location}
              </span>
            </div>
          </div>

          {(error || isDateRangeInvalid) && (
            <div className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>
                {error || 'End date cannot be earlier than the start date.'}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Start Date *
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setError('');
                  }}
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                End Date *
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setError('');
                  }}
                  className={`w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border outline-none ${
                    isDateRangeInvalid
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                      : 'border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20'
                  }`}
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Note to Owner <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Need this for tomorrow's lab exam—can pick up from your block tonight!"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-sm font-semibold transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-xs shadow-indigo-600/20 transition cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
