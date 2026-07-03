'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function AdminLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Authorization failed.');
      }

      router.push('/admin');
      router.refresh();
    } catch (err: any) {
      setError(err.message || 'Incorrect password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-background py-12 px-4 sm:px-6 lg:px-8 text-foreground font-mono">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link href="/" className="flex justify-center text-2xl font-bold text-accent tracking-wider">
          &gt;_ ENERTENDER
        </Link>
        <h2 className="mt-6 text-center text-xl font-bold tracking-tight text-white uppercase">
          SECURE ADMIN GATEWAY
        </h2>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-card border border-border py-8 px-4 shadow sm:rounded-lg sm:px-10">
          <form className="space-y-6" onSubmit={handleLogin}>
            <div>
              <label htmlFor="pass" className="block text-sm font-medium text-muted uppercase">
                ADMIN ACCESS KEY
              </label>
              <div className="mt-1">
                <input
                  id="pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full rounded border-border bg-[#0c0f16] px-3 py-2 text-foreground placeholder-muted focus:border-accent focus:ring-accent sm:text-sm"
                  placeholder="••••••••••••"
                />
              </div>
            </div>

            {error && (
              <div className="rounded border border-red-500/20 bg-red-950/20 p-3 text-sm text-red-400">
                {error}
              </div>
            )}

            <div>
              <button
                type="submit"
                disabled={loading}
                className="flex w-full justify-center bg-accent px-4 py-2 text-sm font-bold text-background rounded hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 disabled:opacity-50 uppercase transition"
              >
                {loading ? 'VERIFYING...' : '[ UNLOCK TERMINAL ]'}
              </button>
            </div>
          </form>

          <div className="mt-6 text-center text-xs">
            <Link href="/" className="text-muted hover:text-accent uppercase hover:underline">
              &lt; Return to home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
