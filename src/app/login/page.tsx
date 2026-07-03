'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) {
        throw authError;
      }

      if (data.session) {
        router.push('/tenders');
        router.refresh();
      }
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-background py-12 px-4 sm:px-6 lg:px-8 text-foreground">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link href="/" className="flex justify-center text-2xl font-bold text-accent tracking-wider font-mono">
          &gt;_ ENERTENDER
        </Link>
        <h2 className="mt-6 text-center text-2xl font-bold tracking-tight text-white font-mono uppercase">
          LOG IN TO CORE CONSOLE
        </h2>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-card border border-border py-8 px-4 shadow sm:rounded-lg sm:px-10">
          <form className="space-y-6" onSubmit={handleLogin}>
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-muted font-mono uppercase">
                Email Address
              </label>
              <div className="mt-1">
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full rounded border-border bg-[#0c0f16] px-3 py-2 text-foreground placeholder-muted font-mono focus:border-accent focus:ring-accent sm:text-sm"
                  placeholder="admin@company.in"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-muted font-mono uppercase">
                Password
              </label>
              <div className="mt-1">
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full rounded border-border bg-[#0c0f16] px-3 py-2 text-foreground placeholder-muted font-mono focus:border-accent focus:ring-accent sm:text-sm"
                />
              </div>
            </div>

            {error && (
              <div className="rounded border border-red-500/20 bg-red-950/20 p-3 text-sm text-red-400 font-mono">
                {error}
              </div>
            )}

            <div>
              <button
                type="submit"
                disabled={loading}
                className="flex w-full justify-center bg-accent px-4 py-2 text-sm font-bold text-background rounded hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 disabled:opacity-50 font-mono uppercase transition"
              >
                {loading ? 'AUTHENTICATING...' : '[ ESTABLISH SESSION ]'}
              </button>
            </div>
          </form>

          <div className="mt-6 text-center text-xs font-mono">
            <span className="text-muted">No account? </span>
            <Link href="/signup" className="font-semibold text-accent hover:underline">
              Sign up here
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
