import { useState, useEffect, useCallback } from 'react';
import {
  Inbox,
  Send,
  Package,
  Star,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Trash2,
  Calendar,
  MapPin,
  Award,
  Plus,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

const STATUS_BADGES = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  returned: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function DashboardPage({
  myItems,
  onRefreshAll,
  onDeleteItem,
  onOpenListModal,
  onShowToast,
}) {
  const { user, refreshUser } = useAuth();
  const [section, setSection] = useState('incoming'); // 'incoming' | 'outgoing' | 'listings'
  const [incoming, setIncoming] = useState([]);
  const [outgoing, setOutgoing] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [inc, out, userStats] = await Promise.all([
        api.getIncomingRequests(),
        api.getOutgoingRequests(),
        api.getUserStats(user.id),
      ]);
      setIncoming(inc);
      setOutgoing(out);
      setStats(userStats);
    } catch (err) {
      onShowToast?.(err.message || 'Failed to load dashboard', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, onShowToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleStatusAction = async (reqId, status, successMsg) => {
    setBusyId(reqId);
    try {
      await api.updateRequestStatus(reqId, status);
      onShowToast?.(successMsg, 'success');
      await Promise.all([loadDashboard(), onRefreshAll(), refreshUser()]);
    } catch (err) {
      onShowToast?.(err.message || 'Action failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* User Trust & Activity Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-1">
            <span>Trust Score</span>
            <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900">
            {Number(stats?.trust_score ?? user?.trust_score ?? 5).toFixed(1)}
            <span className="text-xs font-medium text-slate-400 ml-1">/ 5.0</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-1">
            <span>Completed Returns</span>
            <Award className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900">
            {stats?.completed_returns ?? user?.completed_returns ?? 0}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-1">
            <span>Items Shared</span>
            <Package className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900">
            {stats?.items_shared ?? myItems.length}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-1">
            <span>Pending Incoming</span>
            <Inbox className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900">
            {incoming.filter((r) => r.status === 'pending').length}
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-white border border-slate-200/80 p-1 rounded-xl shadow-2xs">
          <button
            type="button"
            onClick={() => setSection('incoming')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
              section === 'incoming'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Inbox className="w-4 h-4" />
            Incoming Requests ({incoming.length})
          </button>

          <button
            type="button"
            onClick={() => setSection('outgoing')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
              section === 'outgoing'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Send className="w-4 h-4" />
            My Borrow Requests ({outgoing.length})
          </button>

          <button
            type="button"
            onClick={() => setSection('listings')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
              section === 'listings'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Package className="w-4 h-4" />
            My Listings ({myItems.length})
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenListModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          List Another Item
        </button>
      </div>

      {/* Tab Content */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading dashboard activity...
        </div>
      ) : section === 'incoming' ? (
        incoming.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
            No incoming borrow requests for your items yet.
          </div>
        ) : (
          <div className="space-y-3">
            {incoming.map((req) => (
              <div
                key={req.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900 text-sm sm:text-base">
                      {req.item_title}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold capitalize border ${
                        STATUS_BADGES[req.status] || STATUS_BADGES.cancelled
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">
                      Borrower: {req.borrower_name}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {req.borrower_block}
                    </span>
                    <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      {Number(req.borrower_trust_score ?? 5).toFixed(1)} (
                      {req.borrower_completed_returns ?? 0} returns)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {req.start_date} → {req.end_date}
                    </span>
                  </div>

                  {req.note && (
                    <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2 italic">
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
                            `Approved ${req.borrower_name}'s request!`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() =>
                          handleStatusAction(req.id, 'rejected', 'Request declined.')
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-4 h-4" />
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
                          `Marked "${req.item_title}" as returned!`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Mark Returned
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : section === 'outgoing' ? (
        outgoing.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
            You haven&apos;t requested any items yet. Head to Explore to borrow something!
          </div>
        ) : (
          <div className="space-y-3">
            {outgoing.map((req) => (
              <div
                key={req.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900 text-sm sm:text-base">
                      {req.item_title}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold capitalize border ${
                        STATUS_BADGES[req.status] || STATUS_BADGES.cancelled
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span>Owner: {req.owner_name}</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {req.owner_block}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {req.start_date} → {req.end_date}
                    </span>
                  </div>
                </div>

                {req.status === 'pending' && (
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() =>
                      handleStatusAction(req.id, 'cancelled', 'Borrow request cancelled.')
                    }
                    className="self-start sm:self-center px-3.5 py-2 rounded-xl border border-slate-200 hover:border-rose-200 hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    Cancel Request
                  </button>
                )}
              </div>
            ))}
          </div>
        )
      ) : myItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
          You haven&apos;t listed any items yet. Click &ldquo;+ List Item&rdquo; to share one!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {myItems.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 flex items-center justify-between gap-4 shadow-2xs"
            >
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {item.category}
                  </span>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-full capitalize ${
                      item.status === 'available'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <h4 className="font-bold text-slate-900 text-sm sm:text-base">{item.title}</h4>
                <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                  {item.description}
                </p>
              </div>

              {item.status === 'available' && (
                <button
                  type="button"
                  onClick={() => onDeleteItem(item)}
                  title="Remove item"
                  className="p-2.5 rounded-xl border border-slate-200 hover:border-rose-200 hover:bg-rose-50 text-slate-500 hover:text-rose-600 transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
