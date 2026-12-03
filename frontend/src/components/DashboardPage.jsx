import { useState, useEffect, useCallback } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

const STATUS_STYLES = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200/80',
  approved: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
  returned: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  rejected: 'bg-slate-100 text-slate-600 border-slate-200',
  cancelled: 'bg-slate-100 text-slate-500 border-slate-200',
};

export default function DashboardPage({
  myItems,
  incomingRequests,
  outgoingRequests,
  refreshVersion,
  onRefreshAll,
  onDeleteItem,
  onOpenListModal,
  onShowToast,
}) {
  const { user, refreshUser } = useAuth();
  const [section, setSection] = useState('incoming'); // 'incoming' | 'borrows' | 'listings'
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

  const handleStatusAction = async (reqId, status, successMsg) => {
    setBusyId(reqId);
    try {
      await api.updateRequestStatus(reqId, status);
      onShowToast?.(successMsg, 'success');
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

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage incoming requests, active borrows, and your shared listings.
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

      {/* Clean Underline Tabs */}
      <div className="border-b border-slate-200">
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
      </div>

      {/* Tab 1: Incoming Requests */}
      {section === 'incoming' &&
        (incomingRequests.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
            No incoming borrow requests yet.
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            {incomingRequests.map((req) => (
              <div
                key={req.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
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
                  </div>

                  <p className="text-xs text-slate-500">
                    Requested by <span className="text-slate-700 font-medium">{req.borrower_name}</span>{' '}
                    ({req.borrower_block?.replace('Hostel ', '')} ·{' '}
                    {Number(req.borrower_trust_score ?? 5).toFixed(1)}★) ·{' '}
                    <span>
                      {req.start_date} → {req.end_date}
                    </span>
                  </p>

                  {req.note && (
                    <p className="text-xs text-slate-600 bg-[#F9FAFB] border border-slate-200/70 rounded-lg px-3 py-2 mt-1">
                      &ldquo;{req.note}&rdquo;
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {req.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() =>
                          handleStatusAction(
                            req.id,
                            'approved',
                            `Approved ${req.borrower_name}'s request.`
                          )
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition cursor-pointer disabled:opacity-50"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() =>
                          handleStatusAction(
                            req.id,
                            'rejected',
                            `Rejected ${req.borrower_name}'s request.`
                          )
                        }
                        className="px-3.5 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition cursor-pointer disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </>
                  )}

                  {req.status === 'approved' && (
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() =>
                        handleStatusAction(
                          req.id,
                          'returned',
                          `Marked "${req.item_title}" as returned.`
                        )
                      }
                      className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition cursor-pointer disabled:opacity-50"
                    >
                      Mark Returned
                    </button>
                  )}
                </div>
              </div>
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
              <div
                key={req.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-sm font-semibold text-slate-900">
                      {req.item_title}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium capitalize border ${
                        STATUS_STYLES[req.status] || STATUS_STYLES.cancelled
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500">
                    Owner: <span className="text-slate-700 font-medium">{req.owner_name}</span> (
                    {req.owner_block?.replace('Hostel ', '')}) · {req.start_date} →{' '}
                    {req.end_date}
                  </p>

                  {req.note && (
                    <p className="text-xs text-slate-600 bg-[#F9FAFB] border border-slate-200/70 rounded-lg px-3 py-2 mt-1">
                      &ldquo;{req.note}&rdquo;
                    </p>
                  )}
                </div>

                {req.status === 'pending' && (
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() =>
                      handleStatusAction(
                        req.id,
                        'cancelled',
                        `Cancelled request for "${req.item_title}".`
                      )
                    }
                    className="self-start sm:self-center px-3.5 py-1.5 rounded-lg border border-slate-200 hover:border-rose-200 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-xs font-medium transition cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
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
                  className="p-5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900">
                        {item.title}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600">
                        {item.category}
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

                  <button
                    type="button"
                    disabled={deletingItemId === item.id}
                    onClick={() => handleRemoveListing(item)}
                    title={
                      isBorrowed
                        ? 'Mark returned before deleting'
                        : 'Delete item listing'
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition shrink-0 cursor-pointer ${
                      isBorrowed
                        ? 'border-slate-200 bg-slate-50 text-slate-400'
                        : 'border-slate-200 hover:border-rose-200 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              );
            })}
          </div>
        ))}
    </div>
  );
}
