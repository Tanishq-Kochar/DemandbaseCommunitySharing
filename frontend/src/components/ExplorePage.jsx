import {
  Search,
  X,
  Star,
  MapPin,
  BookOpen,
  Calculator,
  Wrench,
  Trophy,
  Cpu,
  LayoutGrid,
  HandHeart,
  CheckCircle2,
  Clock,
  Sparkles,
  Trash2,
  Tag,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const CATEGORY_ICONS = {
  All: LayoutGrid,
  Books: BookOpen,
  Calculators: Calculator,
  Tools: Wrench,
  Sports: Trophy,
  Electronics: Cpu,
};

const CATEGORY_STYLES = {
  Books: 'bg-blue-50 text-blue-700 border-blue-200/70',
  Calculators: 'bg-violet-50 text-violet-700 border-violet-200/70',
  Tools: 'bg-amber-50 text-amber-700 border-amber-200/70',
  Sports: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
  Electronics: 'bg-cyan-50 text-cyan-700 border-cyan-200/70',
};

export default function ExplorePage({
  items,
  categories = ['All'],
  outgoingRequests = [],
  loading,
  search,
  onSearchChange,
  category,
  onCategoryChange,
  availableOnly,
  onAvailableOnlyChange,
  onRequestBorrow,
  onDeleteItem,
  onOpenListModal,
}) {
  const { user } = useAuth();

  // Track items where current user already has a pending borrow request
  const pendingItemIds = new Set(
    outgoingRequests
      .filter((r) => r.status === 'pending')
      .map((r) => Number(r.item_id))
  );

  return (
    <div className="space-y-6">
      {/* Hero Banner & Search Controls */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Explore Campus Resources
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Discover gear shared across hostel blocks—filter by category or availability.
            </p>
          </div>

          {/* Available Only Toggle */}
          <label className="inline-flex items-center gap-3 cursor-pointer select-none self-start md:self-auto bg-slate-50 hover:bg-slate-100/80 border border-slate-200 px-3.5 py-2 rounded-xl transition">
            <div className="relative">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => onAvailableOnlyChange(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-10 h-5.5 bg-slate-300 rounded-full peer peer-checked:bg-emerald-600 transition-colors" />
              <div className="absolute left-0.5 top-0.5 w-4.5 h-4.5 bg-white rounded-full shadow-xs transition-transform peer-checked:translate-x-4.5" />
            </div>
            <span className="text-xs sm:text-sm font-semibold text-slate-700">
              Available Only
            </span>
          </label>
        </div>

        {/* Search Input */}
        <div className="relative mb-4">
          <Search className="w-4.5 h-4.5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by item title, description, owner name, or hostel block..."
            className="w-full pl-11 pr-10 py-3 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none text-sm transition"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Dynamic Category Filter Chips derived from /api/items */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {categories.map((label) => {
            const Icon = CATEGORY_ICONS[label] || Tag;
            const active = category === label;
            return (
              <button
                key={label}
                type="button"
                onClick={() => onCategoryChange(label)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer border ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs shadow-indigo-600/20'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between px-1">
        <p className="text-xs sm:text-sm font-medium text-slate-500">
          {loading
            ? 'Loading campus items...'
            : `Showing ${items.length} ${items.length === 1 ? 'item' : 'items'}${
                category !== 'All' ? ` in ${category}` : ''
              }`}
        </p>
        {(search || category !== 'All' || availableOnly) && (
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              onCategoryChange('All');
              onAvailableOnlyChange(false);
            }}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Item Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 h-64 animate-pulse flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex justify-between">
                  <div className="h-5 w-24 bg-slate-200 rounded-full" />
                  <div className="h-5 w-20 bg-slate-200 rounded-full" />
                </div>
                <div className="h-6 w-3/4 bg-slate-200 rounded-lg" />
                <div className="h-4 w-full bg-slate-100 rounded-lg" />
                <div className="h-4 w-2/3 bg-slate-100 rounded-lg" />
              </div>
              <div className="h-10 w-full bg-slate-200 rounded-xl" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">No matching items found</h3>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Try clearing your search or category filter, or be the first to share one with your hostel block!
          </p>
          <button
            type="button"
            onClick={onOpenListModal}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition cursor-pointer"
          >
            + List an Item
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => {
            const isOwner = user && Number(user.id) === Number(item.owner_id);
            const isAvailable = item.status === 'available';
            const alreadyRequested = pendingItemIds.has(Number(item.id));
            const catStyle =
              CATEGORY_STYLES[item.category] ||
              'bg-indigo-50/70 text-indigo-700 border-indigo-200/70';

            return (
              <div
                key={item.id}
                className="group bg-white rounded-2xl border border-slate-200/80 hover:border-indigo-300 shadow-2xs hover:shadow-md transition-all duration-200 p-5 flex flex-col justify-between"
              >
                <div>
                  {/* Top Row: Category + Condition + Status Badge */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-semibold border ${catStyle}`}
                      >
                        {item.category}
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-medium bg-slate-100 text-slate-600">
                        {item.condition}
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                        isAvailable
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                          : 'bg-amber-50 text-amber-700 border border-amber-200/80'
                      }`}
                    >
                      {isAvailable ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          Available
                        </>
                      ) : (
                        <>
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                          Borrowed
                        </>
                      )}
                    </span>
                  </div>

                  {/* Item Title & Description */}
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-indigo-700 transition line-clamp-1">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1.5 line-clamp-2 min-h-[2.5rem] leading-relaxed">
                    {item.description || 'Well-maintained campus resource ready to borrow.'}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 space-y-3.5">
                  {/* Owner Info Row */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0 border border-slate-200">
                        {(item.owner_name || 'U')[0].toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-800 truncate">
                          {item.owner_name}
                          {isOwner && (
                            <span className="ml-1.5 text-[10px] font-semibold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                              You
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-slate-500 truncate">
                          <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                          <span className="truncate">
                            {item.owner_block || item.block_location}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      title="Owner Trust Score"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200/70 text-amber-800 text-xs font-bold shrink-0"
                    >
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      {Number(item.owner_trust_score ?? item.trust_score ?? 5).toFixed(1)}
                    </div>
                  </div>

                  {/* Action Button */}
                  {isOwner ? (
                    <div className="flex items-center gap-2">
                      <div className="flex-1 py-2 px-3 rounded-xl bg-slate-100 text-slate-600 text-xs font-semibold text-center">
                        Your Listed Item
                      </div>
                      {isAvailable && onDeleteItem && (
                        <button
                          type="button"
                          onClick={() => onDeleteItem(item)}
                          title="Delete listing"
                          className="p-2 rounded-xl border border-slate-200 hover:border-rose-200 hover:bg-rose-50 text-slate-500 hover:text-rose-600 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ) : isAvailable ? (
                    alreadyRequested ? (
                      <div className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs sm:text-sm font-semibold">
                        <Clock className="w-4 h-4 text-amber-600" />
                        Request Pending
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRequestBorrow(item)}
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold shadow-2xs transition cursor-pointer"
                      >
                        <HandHeart className="w-4 h-4" />
                        Request to Borrow
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2.5 px-4 rounded-xl bg-slate-100 text-slate-400 text-xs sm:text-sm font-semibold cursor-not-allowed"
                    >
                      Currently Borrowed
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
