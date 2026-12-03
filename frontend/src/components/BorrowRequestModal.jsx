import { useState, useEffect } from 'react';
import { X, AlertCircle } from 'lucide-react';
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
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/30 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-sm font-semibold text-slate-900">Request to borrow</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
          {/* Item Summary */}
          <div className="rounded-xl bg-[#F9FAFB] border border-slate-200/80 p-3.5">
            <div className="text-sm font-semibold text-slate-900">{item.title}</div>
            <div className="text-xs text-slate-500 mt-1">
              {item.owner_name} · {(item.owner_block || item.block_location || '').replace('Hostel ', '')}
            </div>
          </div>

          {(error || isDateRangeInvalid) && (
            <div className="flex items-start gap-2 rounded-lg bg-rose-50/80 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>
                {error || 'End date cannot be earlier than the start date.'}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Start date
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setError('');
                }}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                End date
              </label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setError('');
                }}
                className={`w-full px-3 py-2 text-xs sm:text-sm rounded-lg border outline-none ${
                  isDateRangeInvalid
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15'
                    : 'border-slate-200 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15'
                }`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Note <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="When you'd like to pick it up..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Sending...' : 'Send request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
