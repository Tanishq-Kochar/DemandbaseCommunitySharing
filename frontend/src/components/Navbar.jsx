import { Plus, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar({
  activeTab,
  onTabChange,
  onOpenListModal,
  pendingIncomingCount = 0,
}) {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 gap-4">
          {/* Left: Brand & Compact Navigation */}
          <div className="flex items-center gap-8">
            <button
              type="button"
              onClick={() => onTabChange('explore')}
              className="flex items-center gap-2 cursor-pointer group"
            >
              <div className="w-6 h-6 rounded-md bg-indigo-600 text-white font-semibold text-xs flex items-center justify-center">
                C
              </div>
              <span className="text-sm font-semibold tracking-tight text-slate-900">
                CampusShare
              </span>
            </button>

            <nav className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onTabChange('explore')}
                className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition cursor-pointer ${
                  activeTab === 'explore'
                    ? 'text-slate-900 bg-slate-100'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Explore
              </button>

              <button
                type="button"
                onClick={() => onTabChange('dashboard')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition cursor-pointer ${
                  activeTab === 'dashboard'
                    ? 'text-slate-900 bg-slate-100'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>My Dashboard</span>
                {pendingIncomingCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-4.5 h-4.5 px-1 rounded-full bg-indigo-600 text-white text-[10px] font-semibold">
                    {pendingIncomingCount}
                  </span>
                )}
              </button>
            </nav>
          </div>

          {/* Right: + List Item, Subtle User Badge, Logout */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenListModal}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>List Item</span>
            </button>

            <div className="hidden sm:block h-4 w-px bg-slate-200" />

            {user && (
              <div className="hidden sm:flex items-center gap-2 text-xs">
                <div className="w-6 h-6 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-medium text-[11px] flex items-center justify-center">
                  {user.name?.[0]?.toUpperCase() || 'U'}
                </div>
                <span className="font-medium text-slate-800">{user.name}</span>
                <span className="text-slate-400">
                  {Number(user.trust_score ?? 5).toFixed(1)}★
                </span>
                <span className="text-slate-300">·</span>
                <span className="text-slate-500 max-w-[140px] truncate">
                  {user.block_location?.replace('Hostel ', '')}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={logout}
              title="Log out"
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Log out</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
