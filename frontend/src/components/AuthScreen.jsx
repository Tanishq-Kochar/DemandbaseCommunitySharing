import { useState } from 'react';
import {
  Sparkles,
  LogIn,
  UserPlus,
  Building2,
  Mail,
  Lock,
  User,
  ArrowRight,
  ShieldCheck,
  Repeat,
  Zap,
} from 'lucide-react';
import { useAuth, DEMO_USERS } from '../context/AuthContext';

export default function AuthScreen() {
  const { login, register, quickDemoLogin } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [blockLocation, setBlockLocation] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoLoadingEmail, setDemoLoadingEmail] = useState(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({
          name,
          email,
          block_location: blockLocation,
          password,
        });
      }
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemo = async (demoUser) => {
    setError('');
    setDemoLoadingEmail(demoUser.email);
    try {
      await quickDemoLogin(demoUser.email);
    } catch (err) {
      setError(err.message || 'Quick demo login failed');
    } finally {
      setDemoLoadingEmail(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/40 to-teal-50/40 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left column: Brand & Quick Demo Login */}
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-100/80 text-indigo-700 text-xs font-semibold tracking-wide">
            <Sparkles className="w-3.5 h-3.5" />
            PEER-TO-PEER CAMPUS RESOURCE SHARING
          </div>

          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/20">
                <Repeat className="w-6 h-6" />
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                Campus<span className="text-indigo-600">Share</span>
              </h1>
            </div>
            <p className="text-slate-600 text-base sm:text-lg leading-relaxed max-w-xl">
              Borrow calculators, textbooks, lab tools, and sports gear from hostel neighbors you trust—instead of buying things you only need for a week.
            </p>
          </div>

          {/* Quick Demo Login Card */}
          <div className="bg-white rounded-2xl border border-indigo-100 shadow-sm p-5 sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-500 fill-amber-500" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
                  Quick Demo Login (One-Click)
                </h2>
              </div>
              <span className="text-xs text-slate-500">Instant switch</span>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Click any seeded student profile below to jump straight into the live campus feed:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {DEMO_USERS.map((demo) => {
                const isBusy = demoLoadingEmail === demo.email;
                return (
                  <button
                    key={demo.email}
                    type="button"
                    disabled={Boolean(demoLoadingEmail) || submitting}
                    onClick={() => handleQuickDemo(demo)}
                    className="group relative text-left rounded-xl border border-slate-200 hover:border-indigo-400 bg-slate-50/70 hover:bg-indigo-50/50 p-3.5 transition-all duration-150 shadow-2xs hover:shadow cursor-pointer disabled:opacity-60"
                  >
                    <div className="flex items-center gap-2.5 mb-2">
                      <div
                        className={`w-9 h-9 rounded-full bg-gradient-to-br ${demo.accent} text-white font-bold text-sm flex items-center justify-center shadow-xs`}
                      >
                        {demo.name[0]}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 text-sm group-hover:text-indigo-700 flex items-center gap-1">
                          {demo.name}
                          <ArrowRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-indigo-600" />
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{demo.block}</div>
                      </div>
                    </div>
                    <div className="text-[11px] font-medium text-slate-600 bg-white rounded-md px-2 py-1 border border-slate-100">
                      {isBusy ? 'Signing in...' : demo.roleHint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-500 pt-1">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Verified Hostel Blocks & Trust Scores
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Repeat className="w-4 h-4 text-indigo-600" />
              Auto-managed Borrow & Return Tracking
            </span>
          </div>
        </div>

        {/* Right column: Login / Register Form */}
        <div className="lg:col-span-5">
          <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/60 border border-slate-200/80 p-6 sm:p-8">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`flex items-center justify-center gap-2 py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LogIn className="w-4 h-4" />
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`flex items-center justify-center gap-2 py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                Register
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Rohan Sharma"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Campus Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@campus.edu"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition"
                  />
                </div>
              </div>

              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Hostel Block / Dorm Room
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={blockLocation}
                      onChange={(e) => setBlockLocation(e.target.value)}
                      placeholder="e.g. Hostel Block D - 402"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || Boolean(demoLoadingEmail)}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm shadow-indigo-600/20 transition cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? mode === 'login'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : mode === 'login'
                    ? 'Sign In to CampusShare'
                    : 'Create Campus Account'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
