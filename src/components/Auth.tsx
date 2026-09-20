import React, { useState } from 'react';
import { KeyRound, Mail, Lock, User, ArrowRight, Github, Chrome, ArrowLeft } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';

import { supabase } from '@/lib/supabase';

interface AuthProps {
  onLogin: () => void;
}

type AuthMode = 'login' | 'signup' | 'forgotPassword';

export default function Auth({ onLogin }: AuthProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [isResetSent, setIsResetSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const { setUser } = useAppStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === 'forgotPassword') {
        const { error } = await supabase.auth.resetPasswordForEmail(email);
        if (error) throw error;
        setIsResetSent(true);
        return;
      }
      
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name }
          }
        });
        if (error) throw error;
        
        if (data.session) {
          onLogin();
        } else {
          setError("Check your email for the confirmation link.");
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;

        if (data.session) {
          onLogin();
        }
      }
    } catch (err: any) {
      setError(err.message || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#1a1c1a] font-sans flex items-center justify-center p-4 relative overflow-hidden">
      {/* Decorative Background Elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-[#d4af37]/10 blur-3xl opacity-50 pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-[#735c00]/5 blur-3xl opacity-50 pointer-events-none" />

      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl shadow-[#1a1c1a]/5 border border-[#efeeeb] p-8 md:p-10 z-10 animate-slideUp">
        {/* Header / Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-full bg-[#faf9f6] flex items-center justify-center shadow-sm border border-[#e3e2e0] mb-4">
            <KeyRound className="text-[#d4af37] w-7 h-7 stroke-[1.5]" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#1a1c1a] tracking-tight text-center">
            {mode === 'login' && 'Welcome back'}
            {mode === 'signup' && 'Create an account'}
            {mode === 'forgotPassword' && 'Reset your password'}
          </h1>
          <p className="text-sm text-[#7f7663] mt-2 text-center">
            {mode === 'login' && 'Enter your details to access your workspace.'}
            {mode === 'signup' && 'Join Rentive to manage your rentals seamlessly.'}
            {mode === 'forgotPassword' && !isResetSent && "Enter your email and we'll send you a link to reset your password."}
            {mode === 'forgotPassword' && isResetSent && "If an account exists, a password reset link has been sent."}
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#7f7663] ml-1">
                Full Name
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-[#a39d91]" />
                </div>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 bg-[#faf9f6] border border-[#efeeeb] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#d4af37]/30 focus:border-[#d4af37] transition-all outline-none text-[#1a1c1a] placeholder-[#a39d91]"
                  placeholder="John Doe"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#7f7663] ml-1">
              Email Address
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <Mail className="h-5 w-5 text-[#a39d91]" />
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-[#faf9f6] border border-[#efeeeb] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#d4af37]/30 focus:border-[#d4af37] transition-all outline-none text-[#1a1c1a] placeholder-[#a39d91]"
                placeholder="name@company.com"
                disabled={isResetSent && mode === 'forgotPassword'}
              />
            </div>
          </div>

          {mode !== 'forgotPassword' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between ml-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#7f7663]">
                  Password
                </label>
                {mode === 'login' && (
                  <button 
                    type="button" 
                    onClick={() => setMode('forgotPassword')}
                    className="text-[11px] font-bold text-[#d4af37] hover:text-[#735c00] transition-colors cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-[#a39d91]" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 bg-[#faf9f6] border border-[#efeeeb] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#d4af37]/30 focus:border-[#d4af37] transition-all outline-none text-[#1a1c1a] placeholder-[#a39d91]"
                  placeholder="••••••••"
                />
              </div>
            </div>
          )}

            {error && (
              <div className="p-3 bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl mb-4">
                {error}
              </div>
            )}

            {!(isResetSent && mode === 'forgotPassword') && (
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-3.5 bg-[#1a1c1a] text-white rounded-xl text-sm font-semibold hover:bg-[#2a2d2a] active:scale-[0.98] transition-all shadow-md shadow-[#1a1c1a]/10 mt-6 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Processing...' : mode === 'login' ? 'Sign In' : mode === 'signup' ? 'Create Account' : 'Send Reset Link'}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            )}
        </form>

        {mode !== 'forgotPassword' && (
          <>
            <div className="mt-8 flex items-center justify-between">
              <hr className="w-full border-[#efeeeb]" />
              <span className="p-2 text-xs font-medium text-[#a39d91] bg-white">or</span>
              <hr className="w-full border-[#efeeeb]" />
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button className="flex items-center justify-center gap-2 py-2.5 px-4 bg-white border border-[#efeeeb] rounded-xl text-sm font-semibold text-[#4d4635] hover:bg-[#faf9f6] transition-colors cursor-pointer">
                <Github className="w-5 h-5" />
                <span className="hidden sm:inline">GitHub</span>
              </button>
              <button className="flex items-center justify-center gap-2 py-2.5 px-4 bg-white border border-[#efeeeb] rounded-xl text-sm font-semibold text-[#4d4635] hover:bg-[#faf9f6] transition-colors cursor-pointer">
                <Chrome className="w-5 h-5 text-blue-500" />
                <span className="hidden sm:inline">Google</span>
              </button>
            </div>

            {/* Toggle Mode */}
            <p className="mt-8 text-center text-sm text-[#7f7663]">
              {mode === 'login' ? "Don't have an account? " : "Already have an account? "}
              <button
                onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
                className="font-bold text-[#d4af37] hover:text-[#735c00] transition-colors cursor-pointer underline-offset-4 hover:underline"
              >
                {mode === 'login' ? 'Sign up' : 'Log in'}
              </button>
            </p>
          </>
        )}

        {mode === 'forgotPassword' && (
          <div className="mt-8 text-center">
            <button
              onClick={() => {
                setMode('login');
                setIsResetSent(false);
              }}
              className="inline-flex items-center gap-1.5 font-bold text-[#4d4635] hover:text-[#1a1c1a] transition-colors cursor-pointer text-sm group"
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
              Back to login
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
