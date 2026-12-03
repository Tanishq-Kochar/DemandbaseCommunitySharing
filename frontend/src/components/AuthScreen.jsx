import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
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
    <div className="min-h-screen bg-[#F9FAFB] flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="w-full max-w-[400px] mx-auto">
        {/* Minimal Brand Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-indigo-600 text-white font-semibold text-sm mb-4 shadow-2xs">
            CS
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            {mode === 'login' ? 'Sign in to CampusShare' : 'Create your campus account'}
          </h1>
          <p className="text-sm text-slate-500 mt-1.5">
            Borrow and share everyday resources across hostel blocks.
          </p>
        </div>

        {/* Auth Card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-6">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 p-0.5 bg-slate-100 rounded-lg mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-1.5 text-xs font-medium rounded-md transition cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-1.5 text-xs font-medium rounded-md transition cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-lg bg-rose-50/80 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Rohan Sharma"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none transition"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Campus email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@campus.edu"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none transition"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Hostel block & room
                </label>
                <input
                  type="text"
                  required
                  value={blockLocation}
                  onChange={(e) => setBlockLocation(e.target.value)}
                  placeholder="Hostel Block D - 402"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none transition"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none transition"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || Boolean(demoLoadingEmail)}
              className="w-full mt-1 py-2 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm transition cursor-pointer disabled:opacity-60"
            >
              {submitting
                ? mode === 'login'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Create account'}
            </button>
          </form>

          {/* Subtle Quick Demo Login Section */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider mb-2.5">
              Quick demo login
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_USERS.map((demo) => {
                const isBusy = demoLoadingEmail === demo.email;
                const shortBlock = demo.block.replace('Hostel ', '').split(' - ')[0];
                return (
                  <button
                    key={demo.email}
                    type="button"
                    disabled={Boolean(demoLoadingEmail) || submitting}
                    onClick={() => handleQuickDemo(demo)}
                    className="group flex flex-col items-start px-2.5 py-2 rounded-lg border border-slate-200 hover:border-slate-300 bg-slate-50/50 hover:bg-slate-50 text-left transition cursor-pointer disabled:opacity-50"
                  >
                    <div className="w-full flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-800 group-hover:text-indigo-600 transition">
                        {isBusy ? '...' : demo.name}
                      </span>
                      <ArrowRight className="w-3 h-3 text-slate-300 group-hover:text-indigo-500 transition" />
                    </div>
                    <span className="text-[11px] text-slate-400 truncate w-full mt-0.5">
                      {shortBlock}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
