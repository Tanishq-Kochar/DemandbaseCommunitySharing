import { useState, useEffect, useMemo } from 'react';
import { X, AlertCircle, Info } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysIso(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function computeSpanDays(startIso, endIso) {
  if (!startIso || !endIso || endIso < startIso) return null;
  const [y1, m1, d1] = startIso.split('-').map(Number);
  const [y2, m2, d2] = endIso.split('-').map(Number);
  const diff = Math.round(
    (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / (1000 * 60 * 60 * 24)
  );
  return Math.max(1, diff + 1);
}

const POLICY_DESCRIPTIONS = {
  fcfs: 'Requests are approved in chronological order (First-Come, First-Served).',
  urgency:
    'Owner prioritizes urgent academic deadlines and exams. Please fill out your urgency details below.',
  shortest_duration:
    'Owner prioritizes shorter borrows for faster turnover. Please specify your borrow dates and estimated usage hours.',
  trust_score:
    'Owner prioritizes high borrower trust scores and reliable return commitments.',
  proximity:
    'Owner prioritizes students in the same or nearby hostel blocks for quick handoff.',
  custom:
    'Owner uses a custom multi-factor priority rule. Please fill out the required fields below.',
};

const PURPOSE_OPTIONS = [
  'Exam / Quiz',
  'Lab Practical',
  'Placement Interview',
  'Assignment / Project',
  'Personal / Club',
];

export default function BorrowRequestModal({
  item,
  onClose,
  onRequestCreated,
  onError,
}) {
  const { user } = useAuth();

  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState(addDaysIso(2));
  const [note, setNote] = useState('');

  // Dynamic algorithm-specific requester fields
  const [urgencyLevel, setUrgencyLevel] = useState('3');
  const [purpose, setPurpose] = useState('Exam / Quiz');
  const [urgencyReason, setUrgencyReason] = useState('');
  const [estimatedHours, setEstimatedHours] = useState('4');
  const [pickupBlock, setPickupBlock] = useState('');
  const [returnCommitment, setReturnCommitment] = useState('');
  const [customAnswers, setCustomAnswers] = useState({});

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (item) {
      setStartDate(todayIso());
      setEndDate(addDaysIso(2));
      setNote('');
      setUrgencyLevel('3');
      setPurpose('Exam / Quiz');
      setUrgencyReason('');
      setEstimatedHours('4');
      setPickupBlock(user?.block_location || '');
      setReturnCommitment('');
      setCustomAnswers({});
      setError('');
    }
  }, [item, user]);

  const policy = item?.priority_policy || 'fcfs';
  const config = item?.priority_config || {};
  const weights = config.weights || {};
  const customQuestions = Array.isArray(config.custom_questions)
    ? config.custom_questions
    : [];

  const needsUrgency =
    policy === 'urgency' || (policy === 'custom' && Number(weights.urgency) > 0);
  const needsDuration =
    policy === 'shortest_duration' ||
    (policy === 'custom' && Number(weights.shortest_duration) > 0);
  const needsTrustCommitment =
    policy === 'trust_score' ||
    (policy === 'custom' && Number(weights.trust_score) > 0);
  const needsProximity =
    policy === 'proximity' ||
    (policy === 'custom' && Number(weights.proximity) > 0);

  const spanDays = useMemo(
    () => computeSpanDays(startDate, endDate),
    [startDate, endDate]
  );

  if (!item) return null;

  const isDateRangeInvalid = Boolean(startDate && endDate && endDate < startDate);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!startDate || !endDate) {
      const msg = 'Please select both a start date and an end date.';
      setError(msg);
      onError?.(msg);
      return;
    }

    if (endDate < startDate) {
      const msg = 'End date must be on or after the start date.';
      setError(msg);
      onError?.(msg);
      return;
    }

    if (needsUrgency && !urgencyReason.trim()) {
      const msg = 'Please provide your urgency reason or academic deadline.';
      setError(msg);
      onError?.(msg);
      return;
    }

    if (needsDuration && (!estimatedHours || Number(estimatedHours) <= 0)) {
      const msg = 'Please enter valid estimated usage hours (> 0).';
      setError(msg);
      onError?.(msg);
      return;
    }

    if (needsProximity && !pickupBlock.trim()) {
      const msg = 'Please confirm your pickup hostel block / room.';
      setError(msg);
      onError?.(msg);
      return;
    }

    if (needsTrustCommitment && !returnCommitment.trim()) {
      const msg = 'Please enter your return commitment plan.';
      setError(msg);
      onError?.(msg);
      return;
    }

    for (const q of customQuestions) {
      if (q.required && !String(customAnswers[q.label] || '').trim()) {
        const msg = `Please fill out "${q.label}".`;
        setError(msg);
        onError?.(msg);
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        item_id: item.id,
        start_date: startDate,
        end_date: endDate,
        note: note.trim(),
        ...(needsUrgency
          ? {
              urgency_level: Number(urgencyLevel),
              purpose,
              urgency_reason: urgencyReason.trim(),
            }
          : {}),
        ...(needsDuration
          ? {
              estimated_hours: Number(estimatedHours),
            }
          : {}),
        ...(needsProximity
          ? {
              pickup_block: pickupBlock.trim(),
            }
          : {}),
        ...(needsTrustCommitment
          ? {
              return_commitment: returnCommitment.trim(),
            }
          : {}),
        ...(customQuestions.length > 0
          ? {
              custom_answers: customAnswers,
            }
          : {}),
      };

      const created = await api.createRequest(payload);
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
        className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
          <h2 className="text-sm font-semibold text-slate-900">Request to borrow</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-4 overflow-y-auto"
          noValidate
        >
          {/* Item & Policy Banner */}
          <div className="rounded-xl bg-[#F9FAFB] border border-slate-200/80 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-900">{item.title}</span>
              <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/70 text-[11px] font-medium shrink-0">
                {item.priority_policy_label || 'First-Come, First-Served'}
              </span>
            </div>
            <div className="text-xs text-slate-500">
              Owner: {item.owner_name} ·{' '}
              {(item.owner_block || item.block_location || '').replace('Hostel ', '')}
            </div>
            <div className="flex items-start gap-1.5 pt-1.5 border-t border-slate-200/70 text-[11px] text-slate-600">
              <Info className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
              <span>{POLICY_DESCRIPTIONS[policy] || POLICY_DESCRIPTIONS.fcfs}</span>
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

          {/* Borrow Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Start date *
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
                End date *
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

          {/* Dynamic Priority Parameters Section */}
          {(needsUrgency ||
            needsDuration ||
            needsTrustCommitment ||
            needsProximity ||
            customQuestions.length > 0) && (
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/30 p-4 space-y-3.5">
              <div className="text-xs font-semibold text-slate-800">
                Priority parameters required by owner
              </div>

              {/* Urgency Inputs */}
              {needsUrgency && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Urgency level *
                      </label>
                      <select
                        value={urgencyLevel}
                        onChange={(e) => setUrgencyLevel(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:border-indigo-600 outline-none"
                      >
                        <option value="4">Critical (Exam / Lab within 24h)</option>
                        <option value="3">High (Graded Deadline / Interview)</option>
                        <option value="2">Medium (Coursework / Study)</option>
                        <option value="1">Low (General / Flexible)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Purpose *
                      </label>
                      <select
                        value={purpose}
                        onChange={(e) => setPurpose(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:border-indigo-600 outline-none"
                      >
                        {PURPOSE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Urgency justification / deadline *
                    </label>
                    <input
                      type="text"
                      required
                      value={urgencyReason}
                      onChange={(e) => setUrgencyReason(e.target.value)}
                      placeholder="e.g. ECE Lab exam tomorrow at 2 PM where scientific calculator is required"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white placeholder:text-slate-400 focus:border-indigo-600 outline-none"
                    />
                  </div>
                </>
              )}

              {/* Shortest Duration Inputs */}
              {needsDuration && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Estimated active usage (hours) *
                    </label>
                    <input
                      type="number"
                      min="0.5"
                      step="0.5"
                      required
                      value={estimatedHours}
                      onChange={(e) => setEstimatedHours(e.target.value)}
                      placeholder="e.g. 3"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:border-indigo-600 outline-none"
                    />
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs text-slate-600">
                    Date span:{' '}
                    <span className="font-semibold text-slate-900">
                      {spanDays ? `${spanDays} ${spanDays === 1 ? 'day' : 'days'}` : '—'}
                    </span>
                  </div>
                </div>
              )}

              {/* Trust Score Commitment Inputs */}
              {needsTrustCommitment && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs bg-white border border-slate-200 rounded-lg px-3 py-2">
                    <span className="text-slate-600">Your verified trust profile</span>
                    <span className="font-semibold text-slate-900">
                      {Number(user?.trust_score ?? 5).toFixed(1)}★ ·{' '}
                      {user?.completed_returns ?? 0} returns
                    </span>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Return & care commitment *
                    </label>
                    <input
                      type="text"
                      required
                      value={returnCommitment}
                      onChange={(e) => setReturnCommitment(e.target.value)}
                      placeholder="e.g. Will return directly to your room before 8 PM on end date"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white placeholder:text-slate-400 focus:border-indigo-600 outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Block Proximity Inputs */}
              {needsProximity && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Your pickup hostel block & room *
                  </label>
                  <input
                    type="text"
                    required
                    value={pickupBlock}
                    onChange={(e) => setPickupBlock(e.target.value)}
                    placeholder="e.g. Hostel Block A - 210"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white placeholder:text-slate-400 focus:border-indigo-600 outline-none"
                  />
                </div>
              )}

              {/* Owner's Custom Requester Questions */}
              {customQuestions.map((q) => (
                <div key={q.label}>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {q.label} {q.required ? '*' : ''}
                  </label>
                  <input
                    type="text"
                    required={q.required}
                    value={customAnswers[q.label] || ''}
                    onChange={(e) =>
                      setCustomAnswers((prev) => ({
                        ...prev,
                        [q.label]: e.target.value,
                      }))
                    }
                    placeholder="Enter details..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white placeholder:text-slate-400 focus:border-indigo-600 outline-none"
                  />
                </div>
              ))}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Additional note <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Preferred pickup time or coordination note..."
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
