import {
  Compass,
  LayoutDashboard,
  Plus,
  LogOut,
  Star,
  Repeat,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar({
  activeTab,
  onTabChange,
  onOpenListModal,
  pendingIncomingCount = 0,
}) {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Brand + Nav Links */}
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onTabChange('explore')}
              className="flex items-center gap-2.5 cursor-pointer group"
            >
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs group-hover:bg-indigo-700 transition">
                <Repeat className="w-5 h-5" />
              </div>
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                Campus<span className="text-indigo-600">Share</span>
              </span>
            </button>

            <nav className="hidden md:flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => onTabChange('explore')}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-semibold transition cursor-pointer ${
                  activeTab === 'explore'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Compass className="w-4 h-4" />
                Explore
              </button>

              <button
                type="button"
                onClick={() => onTabChange('dashboard')}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-semibold transition cursor-pointer ${
                  activeTab === 'dashboard'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                My Dashboard
                {pendingIncomingCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-indigo-600 text-white text-[11px] font-bold">
                    {pendingIncomingCount}
                  </span>
                )}
              </button>
            </nav>
          </div>

          {/* Right Actions: + List Item, User Badge, Logout */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onOpenListModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-xs shadow-indigo-600/20 transition cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>List Item</span>
            </button>

            {/* Current User Badge */}
            {user && (
              <div className="hidden sm:flex items-center gap-2.5 pl-3 pr-2.5 py-1.5 rounded-xl bg-slate-100/90 border border-slate-200/80">
                <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center">
                  {user.name?.[0]?.toUpperCase() || 'U'}
                </div>
                <div className="leading-tight">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-900">{user.name}</span>
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-700 bg-amber-100/80 px-1.5 py-0.2 rounded-md">
                      <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                      {Number(user.trust_score ?? 5).toFixed(1)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Building2 className="w-3 h-3" />
                    <span className="max-w-[130px] truncate">{user.block_location}</span>
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={logout}
              title="Logout / Switch Demo User"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:border-rose-200 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-xs sm:text-sm font-semibold transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden lg:inline">Logout</span>
            </button>
          </div>
        </div>

        {/* Mobile Nav Bar */}
        <div className="flex md:hidden items-center gap-2 pb-3">
          <button
            type="button"
            onClick={() => onTabChange('explore')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              activeTab === 'explore'
                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Explore
          </button>
          <button
            type="button"
            onClick={() => onTabChange('dashboard')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              activeTab === 'dashboard'
                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            My Dashboard
            {pendingIncomingCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px]">
                {pendingIncomingCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
