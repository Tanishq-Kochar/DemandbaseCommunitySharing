import { useState } from 'react';
import { Search, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ItemDetailModal from './ItemDetailModal';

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
  onEditItem,
  onDeleteItem,
  onOpenListModal,
}) {
  const { user } = useAuth();
  const [selectedItem, setSelectedItem] = useState(null);

  const pendingItemIds = new Set(
    outgoingRequests
      .filter((r) => r.status === 'pending')
      .map((r) => Number(r.item_id))
  );

  return (
    <div className="space-y-8">
      {/* Page Heading & Minimal Filter Controls */}
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Explore resources
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Shared textbooks, calculators, tools, and gear from students nearby.
            </p>
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search items, owners, blocks..."
              className="w-full pl-9 pr-8 py-2 bg-white rounded-lg border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none transition shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Category Pills + Available Only Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1 border-b border-slate-200/80">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 sm:pb-2">
            {categories.map((label) => {
              const active = category === label;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => onCategoryChange(label)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4 pb-2">
            {(search || category !== 'All' || availableOnly) && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  onCategoryChange('All');
                  onAvailableOnlyChange(false);
                }}
                className="text-xs font-medium text-slate-500 hover:text-indigo-600 transition cursor-pointer"
              >
                Reset
              </button>
            )}

            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <span className="text-xs font-medium text-slate-600">Available only</span>
              <div className="relative">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => onAvailableOnlyChange(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-8 h-4.5 bg-slate-200 rounded-full peer peer-checked:bg-indigo-600 transition-colors" />
                <div className="absolute left-0.5 top-0.5 w-3.5 h-3.5 bg-white rounded-full shadow-2xs transition-transform peer-checked:translate-x-3.5" />
              </div>
            </label>
          </div>
        </div>
      </div>

      {/* Item Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="bg-white rounded-xl border border-slate-200 p-6 h-48 animate-pulse flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex justify-between">
                  <div className="h-5 w-20 bg-slate-100 rounded-md" />
                  <div className="h-5 w-16 bg-slate-100 rounded-full" />
                </div>
                <div className="h-5 w-3/4 bg-slate-100 rounded-md" />
                <div className="h-4 w-1/2 bg-slate-100 rounded-md" />
              </div>
              <div className="h-9 w-full bg-slate-100 rounded-lg" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <h3 className="text-sm font-semibold text-slate-900">No items match your filters</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            Try adjusting your search or category filter, or list an item to share with your block.
          </p>
          <button
            type="button"
            onClick={onOpenListModal}
            className="mt-4 inline-flex items-center px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition cursor-pointer"
          >
            List an item
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => {
            const isOwner = user && Number(user.id) === Number(item.owner_id);
            const isAvailable = item.status === 'available';
            const alreadyRequested = pendingItemIds.has(Number(item.id));
            const ownerBlock = (item.owner_block || item.block_location || '').replace(
              'Hostel ',
              ''
            );

            return (
              <article
                key={item.id}
                onClick={() => setSelectedItem(item)}
                className="group bg-white rounded-xl border border-slate-200 hover:border-slate-300 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:shadow-[0_4px_12px_rgba(15,23,42,0.05)] transition-all duration-150 p-5 flex flex-col justify-between cursor-pointer"
              >
                <div className="space-y-3">
                  {/* Category Pill + Status Badge */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-600">
                      {item.category}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                        isAvailable ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isAvailable ? 'bg-emerald-500' : 'bg-slate-400'
                        }`}
                      />
                      {isAvailable ? 'Available' : 'Borrowed'}
                    </span>
                  </div>

                  {/* Title */}
                  <h3 className="text-[15px] font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors leading-snug line-clamp-1">
                    {item.title}
                  </h3>

                  {/* Owner + Block + Serving Policy */}
                  <p className="text-xs text-slate-500 truncate">
                    {item.owner_name}
                    {isOwner ? ' (You)' : ''} <span className="text-slate-300">·</span>{' '}
                    {ownerBlock}
                    {item.priority_policy && item.priority_policy !== 'fcfs' && (
                      <>
                        {' '}
                        <span className="text-slate-300">·</span>{' '}
                        <span className="text-indigo-600 font-medium">
                          {item.priority_policy_label}
                        </span>
                      </>
                    )}
                  </p>
                </div>

                {/* Single Clear Primary Action Button */}
                <div className="mt-5 pt-4 border-t border-slate-100">
                  {isOwner ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedItem(item);
                      }}
                      className="w-full py-2 px-3 rounded-lg border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition cursor-pointer"
                    >
                      View details
                    </button>
                  ) : isAvailable ? (
                    alreadyRequested ? (
                      <button
                        type="button"
                        disabled
                        onClick={(e) => e.stopPropagation()}
                        className="w-full py-2 px-3 rounded-lg bg-slate-100 text-slate-500 text-xs font-medium cursor-not-allowed"
                      >
                        Request pending
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRequestBorrow(item);
                        }}
                        className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition cursor-pointer"
                      >
                        Request to borrow
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled
                      onClick={(e) => e.stopPropagation()}
                      className="w-full py-2 px-3 rounded-lg bg-slate-100 text-slate-400 text-xs font-medium cursor-not-allowed"
                    >
                      Borrowed
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Clean Item Details Modal when a card is clicked */}
      <ItemDetailModal
        item={selectedItem}
        alreadyRequested={
          selectedItem ? pendingItemIds.has(Number(selectedItem.id)) : false
        }
        onClose={() => setSelectedItem(null)}
        onRequestBorrow={onRequestBorrow}
        onEditItem={onEditItem}
        onDeleteItem={onDeleteItem}
      />
    </div>
  );
}
