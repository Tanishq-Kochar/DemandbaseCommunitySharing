import { X, Star, MapPin, Trash2, SlidersHorizontal } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function ItemDetailModal({
  item,
  alreadyRequested = false,
  onClose,
  onRequestBorrow,
  onEditItem,
  onDeleteItem,
}) {
  const { user } = useAuth();

  if (!item) return null;

  const isOwner = user && Number(user.id) === Number(item.owner_id);
  const isAvailable = item.status === 'available';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/30 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg overflow-hidden"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
              {item.category}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                isAvailable
                  ? 'bg-emerald-50/70 text-emerald-700 border-emerald-200/80'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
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

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
              {item.title}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed mt-2.5">
              {item.description || 'No additional description provided by the owner.'}
            </p>
          </div>

          {/* Metadata Grid including Allocation Policy */}
          <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-[#F9FAFB] border border-slate-200/80 text-xs">
            <div>
              <div className="text-slate-400 font-medium mb-1">Condition</div>
              <div className="text-slate-800 font-medium">{item.condition}</div>
            </div>
            <div>
              <div className="text-slate-400 font-medium mb-1">Owner trust score</div>
              <div className="inline-flex items-center gap-1 text-slate-800 font-medium">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {Number(item.owner_trust_score ?? item.trust_score ?? 5).toFixed(1)} / 5.0
              </div>
            </div>

            <div className="col-span-2 pt-2 border-t border-slate-200/70">
              <div className="text-slate-400 font-medium mb-0.5">
                Request serving policy
              </div>
              <div className="text-slate-800 font-medium">
                {item.priority_policy_label || 'First-Come, First-Served'}
              </div>
            </div>

            <div className="col-span-2 pt-2 border-t border-slate-200/70 flex items-center justify-between">
              <div>
                <div className="text-slate-400 font-medium mb-0.5">Shared by</div>
                <div className="text-slate-800 font-medium">
                  {item.owner_name}
                  {isOwner ? ' (You)' : ''}
                </div>
              </div>
              <div className="inline-flex items-center gap-1 text-slate-500">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span>{item.owner_block || item.block_location}</span>
              </div>
            </div>
          </div>

          {/* Footer Action */}
          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              Close
            </button>

            {isOwner ? (
              <>
                {onEditItem && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEditItem(item);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    Edit policy
                  </button>
                )}
                {isAvailable && onDeleteItem && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteItem(item);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-medium text-rose-700 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete listing
                  </button>
                )}
              </>
            ) : isAvailable ? (
              alreadyRequested ? (
                <button
                  type="button"
                  disabled
                  className="px-4 py-2 rounded-lg bg-slate-100 text-slate-500 text-xs font-medium cursor-not-allowed"
                >
                  Request pending
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestBorrow(item);
                  }}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition cursor-pointer"
                >
                  Request to borrow
                </button>
              )
            ) : (
              <button
                type="button"
                disabled
                className="px-4 py-2 rounded-lg bg-slate-100 text-slate-400 text-xs font-medium cursor-not-allowed"
              >
                Currently borrowed
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
