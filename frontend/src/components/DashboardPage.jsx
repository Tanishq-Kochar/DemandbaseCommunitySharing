import { useState, useEffect, useCallback, useMemo } from 'react';
import { Trash2, Plus, AlertCircle, Clock, SlidersHorizontal, ArrowUpDown } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import RequestCardRow from './RequestCardRow';

export default function DashboardPage({
  myItems,
  incomingRequests,
  outgoingRequests,
  refreshVersion,
  onRefreshAll,
  onEditItem,
  onDeleteItem,
  onOpenListModal,
  onShowToast,
}) {
  const { user, refreshUser } = useAuth();
  const [section, setSection] = useState('incoming'); // 'incoming' | 'borrows' | 'listings'
  const [sortMode, setSortMode] = useState('priority'); // 'priority' | 'recent'
  const [stats, setStats] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [deletingItemId, setDeletingItemId] = useState(null);

  const loadStats = useCallback(async () => {
    if (!user) return;
    try {
      const userStats = await api.getUserStats(user.id);
      setStats(userStats);
    } catch {
      // fallback to auth context stats
    }
  }, [user]);

  useEffect(() => {
    loadStats();
  }, [loadStats, refreshVersion]);

  const handleStatusAction = async (req, status) => {
    setBusyId(req.id);
    try {
      const result = await api.updateRequestStatus(req.id, status);

      let msg = 'Request updated.';
      if (status === 'approved') {
        msg =
          result.auto_rejected_count > 0
            ? `Approved ${req.borrower_name}'s request (${result.auto_rejected_count} overlapping pending ${
                result.auto_rejected_count === 1 ? 'request' : 'requests'
              } auto-rejected).`
            : `Approved ${req.borrower_name}'s request.`;
      } else if (status === 'rejected') {
        msg = `Rejected ${req.borrower_name}'s request.`;
      } else if (status === 'returned') {
        msg = result.was_late_return
          ? `Marked "${req.item_title}" as returned (late return: ${req.borrower_name}'s trust score adjusted -0.5).`
          : `Marked "${req.item_title}" as returned! (${req.borrower_name}'s trust score +0.1).`;
      } else if (status === 'cancelled') {
        msg = `Cancelled request for "${req.item_title}".`;
      }

      onShowToast?.(msg, 'success');
      await Promise.all([onRefreshAll(), loadStats(), refreshUser()]);
    } catch (err) {
      onShowToast?.(err.message || 'Could not update request status.', 'error');
      await onRefreshAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveListing = async (item) => {
    setDeletingItemId(item.id);
    try {
      await onDeleteItem(item);
      await loadStats();
    } finally {
      setDeletingItemId(null);
    }
  };

  const pendingIncomingCount = incomingRequests.filter((r) => r.status === 'pending').length;

  // Sort incoming requests: in 'priority' mode, show pending requests grouped by item in priority_rank order first, then active borrows, then history
  const sortedIncoming = useMemo(() => {
    if (sortMode === 'recent') return incomingRequests;
    const statusWeight = {
      pending: 0,
      approved: 1,
      returned: 2,
      rejected: 3,
      cancelled: 4,
    };
    return [...incomingRequests].sort((a, b) => {
      const swA = statusWeight[a.status] ?? 5;
      const swB = statusWeight[b.status] ?? 5;
      if (swA !== swB) return swA - swB;

      if (a.status === 'pending' && b.status === 'pending') {
        if (a.item_id === b.item_id) {
          return (a.priority_rank || 99) - (b.priority_rank || 99);
        }
        return b.item_id - a.item_id;
      }

      if (a.status === 'approved' && b.status === 'approved') {
        if (a.due_status === 'overdue' && b.due_status !== 'overdue') return -1;
        if (b.due_status === 'overdue' && a.due_status !== 'overdue') return 1;
      }

      return b.id - a.id;
    });
  }, [incomingRequests, sortMode]);

  // Compute overdue & due-today items across both lent (incoming) and borrowed (outgoing)
  const dueAlerts = useMemo(() => {
    const overdueBorrowed = outgoingRequests.filter(
      (r) => r.status === 'approved' && r.due_status === 'overdue'
    );
    const dueTodayBorrowed = outgoingRequests.filter(
      (r) => r.status === 'approved' && r.due_status === 'due_today'
    );
    const overdueLent = incomingRequests.filter(
      (r) => r.status === 'approved' && r.due_status === 'overdue'
    );
    const dueTodayLent = incomingRequests.filter(
      (r) => r.status === 'approved' && r.due_status === 'due_today'
    );

    const hasOverdue = overdueBorrowed.length > 0 || overdueLent.length > 0;
    const hasDueToday = dueTodayBorrowed.length > 0 || dueTodayLent.length > 0;

    return {
      hasAlert: hasOverdue || hasDueToday,
      hasOverdue,
      overdueBorrowed,
      dueTodayBorrowed,
      overdueLent,
      dueTodayLent,
    };
  }, [incomingRequests, outgoingRequests]);

  return (
    <div className="space-y-8">
      {/* Compact Overdue / Due-Today Alert Banner */}
      {dueAlerts.hasAlert && (
        <div
          className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
            dueAlerts.hasOverdue
              ? 'bg-rose-50/80 border-rose-200 text-rose-900'
              : 'bg-amber-50/80 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-start sm:items-center gap-2.5">
            {dueAlerts.hasOverdue ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5 sm:mt-0" />
            ) : (
              <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
            )}
            <div className="space-y-0.5">
              {dueAlerts.overdueBorrowed.map((r) => (
                <div key={`ob-${r.id}`}>
                  <span className="font-semibold">Overdue borrow:</span> &ldquo;{r.item_title}&rdquo; from{' '}
                  {r.owner_name} is {r.days_overdue} {r.days_overdue === 1 ? 'day' : 'days'} overdue
                  (due {r.end_date}).
                </div>
              ))}
              {dueAlerts.dueTodayBorrowed.map((r) => (
                <div key={`dtb-${r.id}`}>
                  <span className="font-semibold">Due today:</span> &ldquo;{r.item_title}&rdquo; borrowed
                  from {r.owner_name} is due back today.
                </div>
              ))}
              {dueAlerts.overdueLent.map((r) => (
                <div key={`ol-${r.id}`}>
                  <span className="font-semibold">Overdue lend:</span> &ldquo;{r.item_title}&rdquo; borrowed
                  by {r.borrower_name} is {r.days_overdue}{' '}
                  {r.days_overdue === 1 ? 'day' : 'days'} overdue.
                </div>
              ))}
              {dueAlerts.dueTodayLent.map((r) => (
                <div key={`dtl-${r.id}`}>
                  <span className="font-semibold">Due back today:</span> &ldquo;{r.item_title}&rdquo; borrowed
                  by {r.borrower_name} is due today.
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(dueAlerts.overdueBorrowed.length > 0 ||
              dueAlerts.dueTodayBorrowed.length > 0) &&
              section !== 'borrows' && (
                <button
                  type="button"
                  onClick={() => setSection('borrows')}
                  className="px-2.5 py-1 rounded-lg bg-white/90 border border-current/20 font-medium hover:bg-white transition cursor-pointer"
                >
                  View My Borrows
                </button>
              )}
            {(dueAlerts.overdueLent.length > 0 ||
              dueAlerts.dueTodayLent.length > 0) &&
              section !== 'incoming' && (
                <button
                  type="button"
                  onClick={() => setSection('incoming')}
                  className="px-2.5 py-1 rounded-lg bg-white/90 border border-current/20 font-medium hover:bg-white transition cursor-pointer"
                >
                  View Incoming
                </button>
              )}
          </div>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage priority-ranked incoming requests, negotiations, active borrows, and listings.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenListModal}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          List an item
        </button>
      </div>

      {/* Minimal Stat Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-medium text-slate-500">Trust score</div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-semibold tracking-tight text-slate-900">
              {Number(stats?.trust_score ?? user?.trust_score ?? 5).toFixed(1)}
            </span>
            <span className="text-xs text-slate-400">/ 5.0</span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-medium text-slate-500">Completed returns</div>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            {stats?.completed_returns ?? user?.completed_returns ?? 0}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-medium text-slate-500">Items listed</div>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            {stats?.items_shared ?? myItems.length}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-medium text-slate-500">Pending requests</div>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            {pendingIncomingCount}
          </div>
        </div>
      </div>

      {/* Clean Underline Tabs + Sort Control */}
      <div className="border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <nav className="flex items-center gap-6 -mb-px overflow-x-auto">
          <button
            type="button"
            onClick={() => setSection('incoming')}
            className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap transition cursor-pointer ${
              section === 'incoming'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Incoming Requests ({incomingRequests.length})
          </button>

          <button
            type="button"
            onClick={() => setSection('borrows')}
            className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap transition cursor-pointer ${
              section === 'borrows'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            My Borrows ({outgoingRequests.length})
          </button>

          <button
            type="button"
            onClick={() => setSection('listings')}
            className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap transition cursor-pointer ${
              section === 'listings'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            My Listings ({myItems.length})
          </button>
        </nav>

        {section === 'incoming' && incomingRequests.length > 1 && (
          <button
            type="button"
            onClick={() =>
              setSortMode((prev) => (prev === 'priority' ? 'recent' : 'priority'))
            }
            className="self-start sm:self-auto mb-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 cursor-pointer"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <span>
              Sort: {sortMode === 'priority' ? 'Priority Rank' : 'Most Recent'}
            </span>
          </button>
        )}
      </div>

      {/* Tab 1: Incoming Requests */}
      {section === 'incoming' &&
        (sortedIncoming.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
            No incoming borrow requests yet.
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            {sortedIncoming.map((req) => (
              <RequestCardRow
                key={req.id}
                req={req}
                role="owner"
                busy={busyId === req.id}
                onStatusAction={handleStatusAction}
                onRefreshAll={onRefreshAll}
                onShowToast={onShowToast}
              />
            ))}
          </div>
        ))}

      {/* Tab 2: My Borrows */}
      {section === 'borrows' &&
        (outgoingRequests.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
            You haven&apos;t requested any items yet.
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            {outgoingRequests.map((req) => (
              <RequestCardRow
                key={req.id}
                req={req}
                role="borrower"
                busy={busyId === req.id}
                onStatusAction={handleStatusAction}
                onRefreshAll={onRefreshAll}
                onShowToast={onShowToast}
              />
            ))}
          </div>
        ))}

      {/* Tab 3: My Listings */}
      {section === 'listings' &&
        (myItems.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
            You haven&apos;t listed any items yet.
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            {myItems.map((item) => {
              const isBorrowed = item.status === 'borrowed';
              return (
                <div
                  key={item.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900">
                        {item.title}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600">
                        {item.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                        {item.priority_policy_label || 'First-Come, First-Served'}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          !isBorrowed ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            !isBorrowed ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                        {!isBorrowed ? 'Available' : 'Borrowed'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 line-clamp-1">
                      {item.condition}
                      {item.description ? ` · ${item.description}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {onEditItem && (
                      <button
                        type="button"
                        onClick={() => onEditItem(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        Edit policy
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={deletingItemId === item.id}
                      onClick={() => handleRemoveListing(item)}
                      title={
                        isBorrowed
                          ? 'Mark returned before deleting'
                          : 'Delete item listing'
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${
                        isBorrowed
                          ? 'border-slate-200 bg-slate-50 text-slate-400'
                          : 'border-slate-200 hover:border-rose-200 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
    </div>
  );
}
