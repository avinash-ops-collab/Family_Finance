import React, { useState } from 'react';
import { Eye, EyeOff, IndianRupee, Lock, Mail, ShieldCheck, User as UserIcon } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';

export const AuthScreen: React.FC = () => {
  const { signInWithGoogle, signInWithEmail, registerWithEmail, sendPasswordReset, enterDemoMode, firebaseUser, logout } =
    useFinance();
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const unverifiedPending = Boolean(firebaseUser && !firebaseUser.emailVerified);

  const handleGoogle = async () => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email.trim(), password);
      } else if (mode === 'register') {
        if (!name.trim()) throw new Error('Please enter your full name.');
        await registerWithEmail(name.trim(), email.trim(), password);
        setInfo('Account created. Verify the link sent to your email, then sign in.');
        setMode('login');
      } else {
        await sendPasswordReset(email.trim());
        setInfo('Password reset email sent. Check your inbox.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      if (msg.includes('operation-not-allowed')) {
        setError(
          'Email/Password sign-in is not yet enabled in your Firebase Console. Use Google Sign-In below or enable Email/Password under Authentication > Sign-in method.'
        );
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="lg:w-5/12 bg-[#0A1E3F] text-white p-8 lg:p-12 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-400/15 border border-blue-300/30 flex items-center justify-center">
              <IndianRupee className="w-6 h-6 text-teal-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Family Finance</h1>
              <p className="text-xs text-blue-200/80">Manage Expenses. Plan Needs. Grow Savings.</p>
            </div>
          </div>

          <div className="mt-10 space-y-6">
            <h2 className="text-3xl lg:text-4xl font-bold leading-tight text-blue-50">
              One calm ledger for your entire household.
            </h2>
            <p className="text-sm text-blue-100/85 leading-relaxed max-w-md">
              Record daily income and expenses in Indian Rupees (₹), track monthly budgets, coordinate family needs,
              never miss a bill or reminder, and review automatic monthly and annual savings reports.
            </p>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-blue-900/70 grid grid-cols-2 gap-4 text-xs text-blue-100/80">
          <div>
            <p className="font-semibold text-white">Family Isolation</p>
            <p className="mt-1 text-slate-400">Role-based access for Owner, Adult & Viewer members.</p>
          </div>
          <div>
            <p className="font-semibold text-white">INR Precision</p>
            <p className="mt-1 text-slate-400">Integer paise accounting with Indian ₹ numbering.</p>
          </div>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
          {unverifiedPending ? (
            <div className="space-y-4">
              <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">Verify your email</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Signed in as <strong>{firebaseUser?.email}</strong>, but your email is not verified yet. Please click the
                verification link in your inbox, then sign in again—or continue with Google Sign-In.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={logout}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Back to Sign In
                </button>
                <button
                  onClick={handleGoogle}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-sm font-medium hover:opacity-90"
                >
                  Use Google Sign-In
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : 'Reset password'}
                </h3>
                <ShieldCheck className="w-5 h-5 text-teal-600 dark:text-teal-400" />
              </div>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Sync household finances securely across web and Android.
              </p>

              <button
                type="button"
                onClick={handleGoogle}
                disabled={loading}
                className="mt-6 w-full min-h-[44px] flex items-center justify-center gap-3 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-sm font-semibold hover:opacity-95 transition disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                Continue with Google
              </button>

              <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                <span className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
                <span>or with email</span>
                <span className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
              </div>

              {error && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}
              {info && (
                <div className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
                  {info}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Rajesh Sharma"
                        className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="family@example.com"
                      className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                {mode !== 'reset' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Password</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type={showPwd ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full min-h-[44px] pl-9 pr-10 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd((v) => !v)}
                        aria-label="Toggle password visibility"
                        className="absolute right-2 top-1.5 p-2 text-slate-400 hover:text-slate-600"
                      >
                        {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition disabled:opacity-60"
                >
                  {loading
                    ? 'Please wait...'
                    : mode === 'login'
                      ? 'Sign In with Email'
                      : mode === 'register'
                        ? 'Create Account'
                        : 'Send Reset Email'}
                </button>
              </form>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                {mode === 'login' ? (
                  <>
                    <button type="button" onClick={() => setMode('register')} className="hover:text-teal-600 font-medium">
                      Create new account
                    </button>
                    <button type="button" onClick={() => setMode('reset')} className="hover:text-teal-600">
                      Forgot password?
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={() => setMode('login')} className="hover:text-teal-600 font-medium">
                    Back to sign in
                  </button>
                )}
              </div>

              <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={enterDemoMode}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl border border-dashed border-teal-500/50 text-teal-700 dark:text-teal-300 text-xs font-semibold hover:bg-teal-50 dark:hover:bg-teal-950/30 transition"
                >
                  Explore Isolated Demo Mode (Sample ₹ INR Household)
                </button>
                <p className="mt-1.5 text-[11px] text-center text-slate-400">
                  Demo data stays local in memory and never mixes with real family records.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
