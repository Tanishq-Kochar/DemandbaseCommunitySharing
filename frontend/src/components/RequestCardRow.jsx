import { useState, useEffect, useCallback } from 'react';
import {
  MessageSquare,
  Calendar,
  Send,
  BellRing,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

const STATUS_STYLES = {
  pending: 'bg-slate-100 text-slate-700 border-slate-200',
  approved: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
  returned: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  rejected: 'bg-slate-100 text-slate-500 border-slate-200',
  cancelled: 'bg-slate-100 text-slate-500 border-slate-200',
};

function formatMessageTime(ts) {
  if (!ts) return '';
  const iso = ts.includes('T') ? ts : `${ts.replace(' ', 'T')}Z`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return ts;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function RequestCardRow({
  req,
  role, // 'owner' | 'borrower'
  busy,
  onStatusAction,
  onRefreshAll,
  onShowToast,
}) {
  const { user } = useAuth();

  // Inline negotiation thread state
  const [threadOpen, setThreadOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [draftMessage, setDraftMessage] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [sendingReminder, setSendingReminder] = useState(false);

  // Inline edit dates state (for pending requests)
  const [editingDates, setEditingDates] = useState(false);
  const [startDate, setStartDate] = useState(req.start_date);
  const [endDate, setEndDate] = useState(req.end_date);
  const [savingDates, setSavingDates] = useState(false);

  const loadMessages = useCallback(async () => {
    setLoadingMessages(true);
    try {
      const data = await api.getRequestMessages(req.id);
      setMessages(data);
    } catch (err) {
      onShowToast?.(err.message || 'Could not load messages.', 'error');
    } finally {
      setLoadingMessages(false);
    }
  }, [req.id, onShowToast]);

  useEffect(() => {
    if (threadOpen) {
      loadMessages();
    }
  }, [threadOpen, loadMessages]);

  const handleToggleEditDates = () => {
    setStartDate(req.start_date);
    setEndDate(req.end_date);
    setEditingDates((prev) => !prev);
  };

  const handleSaveDates = async (e) => {
    e.preventDefault();
    if (!startDate || !endDate) {
      onShowToast?.('Please select both start and end dates.', 'error');
      return;
    }
    if (endDate < startDate) {
      onShowToast?.('End date must be on or after the start date.', 'error');
      return;
    }

    setSavingDates(true);
    try {
      await api.updateRequestDates(req.id, {
        start_date: startDate,
        end_date: endDate,
      });
      onShowToast?.(
        `Updated borrow dates to ${startDate} → ${endDate}.`,
        'success'
      );
      setEditingDates(false);
      await onRefreshAll();
    } catch (err) {
      onShowToast?.(err.message || 'Failed to update dates.', 'error');
    } finally {
      setSavingDates(false);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    const text = draftMessage.trim();
    if (!text) return;

    setSendingMessage(true);
    try {
      const created = await api.sendRequestMessage(req.id, text);
      setMessages((prev) => [...prev, created]);
      setDraftMessage('');
      await onRefreshAll();
    } catch (err) {
      onShowToast?.(err.message || 'Failed to send message.', 'error');
    } finally {
      setSendingMessage(false);
    }
  };

  const handleSendReminder = async () => {
    const reminderText =
      req.due_status === 'overdue'
        ? `Reminder: "${req.item_title}" was due on ${req.end_date} (${req.days_overdue} ${
            req.days_overdue === 1 ? 'day' : 'days'
          } overdue). Please let me know when you can drop it off!`
        : `Friendly reminder: "${req.item_title}" is due back today (${req.end_date}). Let me know when works to return it!`;

    setSendingReminder(true);
    try {
      const created = await api.sendRequestMessage(req.id, reminderText);
      if (threadOpen) {
        setMessages((prev) => [...prev, created]);
      }
      onShowToast?.(`Reminder sent to ${req.borrower_name}.`, 'success');
      await onRefreshAll();
    } catch (err) {
      onShowToast?.(err.message || 'Failed to send reminder.', 'error');
    } finally {
      setSendingReminder(false);
    }
  };

  const isOwner = role === 'owner';
  const isOverdue = req.status === 'approved' && req.due_status === 'overdue';
  const isDueToday = req.status === 'approved' && req.due_status === 'due_today';
  const msgCount = threadOpen
    ? Math.max(Number(req.message_count || 0), messages.length)
    : Number(req.message_count || 0);

  const customAnswerEntries =
    req.custom_answers && typeof req.custom_answers === 'object'
      ? Object.entries(req.custom_answers).filter(([, val]) => String(val || '').trim())
      : [];

  const hasPriorityMetadata =
    Boolean(req.urgency_label) ||
    Boolean(req.urgency_reason) ||
    Boolean(req.estimated_hours) ||
    Boolean(req.return_commitment) ||
    (req.item_priority_policy === 'proximity' && Boolean(req.pickup_block)) ||
    customAnswerEntries.length > 0;

  return (
    <div className="p-5 space-y-3.5">
      {/* Main Top Row */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          {/* Title + Status + Priority Rank + Due + Overlap Badges */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-slate-900">
              {req.item_title}
            </span>

            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-medium capitalize border ${
                STATUS_STYLES[req.status] || STATUS_STYLES.cancelled
              }`}
            >
              {req.status === 'approved' ? 'Borrowed' : req.status}
            </span>

            {/* Priority Rank / Policy Badge on Pending Requests */}
            {req.status === 'pending' && req.priority_rank && (
              req.priority_rank === 1 && req.pending_pool_size > 1 ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  <Sparkles className="w-3 h-3" />
                  #1 Recommended · {req.item_priority_policy_label}
                </span>
              ) : req.pending_pool_size > 1 ? (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                  Priority #{req.priority_rank} of {req.pending_pool_size} ·{' '}
                  {req.item_priority_policy_label}
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-50 text-slate-600 border border-slate-200">
                  {req.item_priority_policy_label}
                </span>
              )
            )}

            {req.status === 'returned' && req.returned_late && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
                Returned late
              </span>
            )}

            {isOverdue && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                Overdue ({req.days_overdue} {req.days_overdue === 1 ? 'day' : 'days'})
              </span>
            )}

            {isDueToday && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                Due Today
              </span>
            )}

            {req.has_overlap && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                ⚠️ Date Overlap
              </span>
            )}
          </div>

          {/* Participant & Dates Summary */}
          <p className="text-xs text-slate-500">
            {isOwner ? (
              <>
                Borrower:{' '}
                <span className="text-slate-700 font-medium">{req.borrower_name}</span> (
                {req.borrower_block?.replace('Hostel ', '')} ·{' '}
                {Number(req.borrower_trust_score ?? 5).toFixed(1)}★)
              </>
            ) : (
              <>
                Owner:{' '}
                <span className="text-slate-700 font-medium">{req.owner_name}</span> (
                {req.owner_block?.replace('Hostel ', '')})
              </>
            )}{' '}
            ·{' '}
            <span className="text-slate-700 font-medium">
              {req.start_date} → {req.end_date}
            </span>
            {req.status === 'pending' && req.priority_summary && (
              <>
                {' '}
                · <span className="text-indigo-600 font-medium">{req.priority_summary}</span>
              </>
            )}
          </p>

          {/* Submitted Priority Parameters Box */}
          {hasPriorityMetadata && (
            <div className="rounded-lg bg-slate-50/90 border border-slate-200/80 px-3 py-2 text-xs text-slate-600 space-y-1 mt-1">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {req.urgency_label && (
                  <span>
                    <span className="font-medium text-slate-700">Urgency:</span>{' '}
                    {req.urgency_label}
                    {req.purpose ? ` (${req.purpose})` : ''}
                  </span>
                )}
                {req.estimated_hours && (
                  <span>
                    <span className="font-medium text-slate-700">Est. usage:</span>{' '}
                    {req.estimated_hours}h
                  </span>
                )}
                {req.pickup_block && req.item_priority_policy === 'proximity' && (
                  <span>
                    <span className="font-medium text-slate-700">Pickup block:</span>{' '}
                    {req.pickup_block}
                  </span>
                )}
                {customAnswerEntries.map(([label, val]) => (
                  <span key={label}>
                    <span className="font-medium text-slate-700">{label}:</span> {val}
                  </span>
                ))}
              </div>
              {req.urgency_reason && (
                <div>
                  <span className="font-medium text-slate-700">Deadline / reason:</span>{' '}
                  {req.urgency_reason}
                </div>
              )}
              {req.return_commitment && (
                <div>
                  <span className="font-medium text-slate-700">Return commitment:</span>{' '}
                  {req.return_commitment}
                </div>
              )}
            </div>
          )}

          {/* Conflicting Overlap Details */}
          {req.has_overlap && Array.isArray(req.overlapping_requests) && (
            <div className="flex items-start gap-2 rounded-lg bg-amber-50/70 border border-amber-200/80 px-3 py-2 text-xs text-amber-900 mt-1">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-medium">Conflicting dates: </span>
                {req.overlapping_requests.map((o, idx) => (
                  <span key={o.id}>
                    {idx > 0 ? '; ' : ''}
                    {o.borrower_name} ({o.start_date} → {o.end_date}
                    {o.status === 'approved' ? ', approved' : ''})
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Optional Request Note */}
          {req.note && (
            <p className="text-xs text-slate-600 bg-[#F9FAFB] border border-slate-200/70 rounded-lg px-3 py-2 mt-1">
              &ldquo;{req.note}&rdquo;
            </p>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {/* Edit Dates button on pending requests */}
          {req.status === 'pending' && (
            <button
              type="button"
              onClick={handleToggleEditDates}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${
                editingDates
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              Edit Dates
            </button>
          )}

          {/* Message / Negotiate toggle button */}
          <button
            type="button"
            onClick={() => setThreadOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${
              threadOpen
                ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Message / Negotiate</span>
            {msgCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-slate-200/80 text-slate-700 text-[10px] font-semibold">
                {msgCount}
              </span>
            )}
          </button>

          {/* Owner Actions */}
          {isOwner && req.status === 'pending' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => onStatusAction(req, 'approved')}
                className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition cursor-pointer disabled:opacity-50"
              >
                Approve
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onStatusAction(req, 'rejected')}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition cursor-pointer disabled:opacity-50"
              >
                Reject
              </button>
            </>
          )}

          {isOwner && req.status === 'approved' && (
            <>
              {(isOverdue || isDueToday) && (
                <button
                  type="button"
                  disabled={sendingReminder || busy}
                  onClick={handleSendReminder}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-medium transition cursor-pointer disabled:opacity-50"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  {sendingReminder ? 'Sending...' : 'Send Reminder'}
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={() => onStatusAction(req, 'returned')}
                className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition cursor-pointer disabled:opacity-50"
              >
                Mark Returned
              </button>
            </>
          )}

          {/* Borrower Cancel Action */}
          {!isOwner && req.status === 'pending' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onStatusAction(req, 'cancelled')}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 hover:border-rose-200 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-xs font-medium transition cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* Inline Edit Dates Form (for pending requests) */}
      {editingDates && req.status === 'pending' && (
        <form
          onSubmit={handleSaveDates}
          className="rounded-xl bg-[#F9FAFB] border border-slate-200 p-3.5 flex flex-wrap items-end gap-3"
        >
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              New start date
            </label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:border-indigo-600 outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              New end date
            </label>
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:border-indigo-600 outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={savingDates}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition cursor-pointer disabled:opacity-50"
            >
              {savingDates ? 'Saving...' : 'Save dates'}
            </button>
            <button
              type="button"
              onClick={() => setEditingDates(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-medium transition cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Inline Message / Negotiation Thread */}
      {threadOpen && (
        <div className="rounded-xl bg-[#F9FAFB] border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">
              Negotiation & coordination thread
            </span>
            {req.status === 'pending' && !editingDates && (
              <button
                type="button"
                onClick={handleToggleEditDates}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                Adjust dates
              </button>
            )}
          </div>

          {loadingMessages ? (
            <p className="text-xs text-slate-400 py-2">Loading messages...</p>
          ) : messages.length === 0 ? (
            <p className="text-xs text-slate-400 py-2">
              No messages yet. Coordinate pickup times or date adjustments below.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {messages.map((msg) => {
                const isMine = user && Number(msg.sender_id) === Number(user.id);
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isMine ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed border ${
                        isMine
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-800 border-slate-200'
                      }`}
                    >
                      <div
                        className={`text-[10px] font-medium mb-0.5 ${
                          isMine ? 'text-indigo-200' : 'text-slate-400'
                        }`}
                      >
                        {isMine ? 'You' : msg.sender_name} ·{' '}
                        {formatMessageTime(msg.created_at)}
                      </div>
                      <div>{msg.message}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <form onSubmit={handleSendMessage} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={draftMessage}
              onChange={(e) => setDraftMessage(e.target.value)}
              placeholder={`Message ${isOwner ? req.borrower_name : req.owner_name}...`}
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none"
            />
            <button
              type="submit"
              disabled={sendingMessage || !draftMessage.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
