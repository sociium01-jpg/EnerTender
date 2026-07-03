'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { Bookmark, BookmarkCheck, Filter, LogOut, RefreshCw, Search } from 'lucide-react';

const CATEGORIES = ["Solar EPC", "Transmission", "O&M", "Supply — Equipment", "Metering", "Civil", "Other"];
const VALUE_BUCKETS = ["<50L", "50L-1Cr", "1-5Cr", "5-25Cr", "25Cr+", "Not specified"];
const AUTHORITIES = [
  "Solar Energy Corporation of India (SECI)",
  "National Thermal Power Corporation (NTPC)",
  "Government e-Marketplace (GeM)",
  "Telangana State Southern Power Distribution Company (TSSPDCL)"
];

interface Tender {
  id: string;
  title: string;
  authority: string;
  publish_date: string;
  deadline: string;
  summary: string;
  work_category: string;
  value_bucket: string;
  deadline_urgency: 'red' | 'amber' | 'green';
  bookmarks?: { id: string }[];
}

export default function TendersFeed() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<any>(null);
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [totalCount, setTotalCount] = useState(0);

  // Filters & Pagination State
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [valueBucket, setValueBucket] = useState('');
  const [authority, setAuthority] = useState('');
  const [urgency, setUrgency] = useState('');
  const [sortBy, setSortBy] = useState('newest'); // 'newest' or 'deadline'
  const [page, setPage] = useState(1);
  const limit = 10;

  // Session verification
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push('/login');
      } else {
        setSession(session);
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        router.push('/login');
      } else {
        setSession(session);
      }
    });

    return () => subscription.unsubscribe();
  }, [router]);

  // Fetch tenders handler
  const fetchTenders = useCallback(async () => {
    if (!session) return;
    setLoading(true);

    try {
      let query = supabase
        .from('tenders')
        .select('*, bookmarks(id)', { count: 'exact' })
        .eq('ai_status', 'ok');

      if (search.trim()) {
        query = query.ilike('title', `%${search}%`);
      }
      if (category) {
        query = query.eq('work_category', category);
      }
      if (valueBucket) {
        query = query.eq('value_bucket', valueBucket);
      }
      if (authority) {
        query = query.eq('authority', authority);
      }
      if (urgency) {
        query = query.eq('deadline_urgency', urgency);
      }

      if (sortBy === 'deadline') {
        query = query.order('deadline', { ascending: true });
      } else {
        query = query.order('publish_date', { ascending: false });
      }

      const from = (page - 1) * limit;
      const to = from + limit - 1;

      const { data, count, error } = await query.range(from, to);

      if (error) throw error;
      setTenders(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      console.error('Error fetching tenders:', err);
    } finally {
      setLoading(false);
    }
  }, [session, search, category, valueBucket, authority, urgency, sortBy, page]);

  useEffect(() => {
    fetchTenders();
  }, [fetchTenders]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  const toggleBookmark = async (e: React.MouseEvent, tenderId: string, isBookmarked: boolean, bookmarkId?: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!session) return;

    try {
      if (isBookmarked && bookmarkId) {
        // Delete bookmark
        const { error } = await supabase.from('bookmarks').delete().eq('id', bookmarkId);
        if (error) throw error;
      } else {
        // Create bookmark
        const { error } = await supabase.from('bookmarks').insert({
          user_id: session.user.id,
          tender_id: tenderId,
        });
        if (error) throw error;
      }
      fetchTenders(); // Refresh list to update bookmark states
    } catch (err) {
      console.error('Bookmark error:', err);
    }
  };

  const getUrgencyColor = (urg: string) => {
    switch (urg) {
      case 'red': return 'border-red-500 text-red-400 bg-red-950/20';
      case 'amber': return 'border-amber-500 text-amber-400 bg-amber-950/20';
      case 'green': return 'border-green-500 text-green-400 bg-green-950/20';
      default: return 'border-border text-muted bg-card';
    }
  };

  const totalPages = Math.ceil(totalCount / limit);

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      {/* Top Navbar */}
      <header className="border-b border-border bg-card px-4 py-3 sticky top-0 z-10">
        <div className="mx-auto max-w-7xl flex items-center justify-between">
          <Link href="/" className="text-xl font-bold text-accent tracking-wider font-mono">
            &gt;_ ENERTENDER
          </Link>
          <div className="flex items-center space-x-3">
            <span className="hidden md:inline text-xs text-muted font-mono bg-border/20 px-2.5 py-1 rounded">
              USER: {session?.user?.email}
            </span>
            <Link 
              href="/admin" 
              className="text-xs font-mono border border-border px-2 py-1 rounded text-muted hover:text-accent"
            >
              [ ADMIN ]
            </Link>
            <button 
              onClick={handleSignOut}
              className="text-muted hover:text-accent p-1.5 transition rounded border border-transparent hover:border-border"
              title="Logout"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="mx-auto max-w-7xl w-full flex-grow p-4 md:py-8 grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Filters Sidebar */}
        <aside className="lg:col-span-1 space-y-6">
          <div className="border border-border bg-card p-4 rounded">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-border">
              <span className="font-mono text-sm font-bold uppercase tracking-wider text-accent flex items-center gap-1.5">
                <Filter size={14} /> Telemetry Filters
              </span>
              <button 
                onClick={() => {
                  setSearch('');
                  setCategory('');
                  setValueBucket('');
                  setAuthority('');
                  setUrgency('');
                  setSortBy('newest');
                  setPage(1);
                }}
                className="text-[10px] font-mono text-muted hover:text-accent uppercase"
              >
                [ Reset ]
              </button>
            </div>

            <div className="space-y-4">
              {/* Search */}
              <div>
                <label className="block text-xs font-mono uppercase text-muted mb-1">Search Keywords</label>
                <div className="relative">
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    className="w-full text-xs font-mono bg-[#0c0f16] border border-border p-2 pr-8 rounded"
                    placeholder="Enter keywords..."
                  />
                  <Search size={14} className="absolute right-2.5 top-2.5 text-muted" />
                </div>
              </div>

              {/* Sort By */}
              <div>
                <label className="block text-xs font-mono uppercase text-muted mb-1">Sort Orders</label>
                <select
                  value={sortBy}
                  onChange={(e) => { setSortBy(e.target.value); setPage(1); }}
                  className="w-full text-xs font-mono bg-[#0c0f16] border border-border p-2 rounded"
                >
                  <option value="newest">Newest Ingested</option>
                  <option value="deadline">Deadline (Soonest)</option>
                </select>
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-mono uppercase text-muted mb-1">Work Categories</label>
                <select
                  value={category}
                  onChange={(e) => { setCategory(e.target.value); setPage(1); }}
                  className="w-full text-xs font-mono bg-[#0c0f16] border border-border p-2 rounded"
                >
                  <option value="">All Categories</option>
                  {CATEGORIES.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              {/* Value Bucket */}
              <div>
                <label className="block text-xs font-mono uppercase text-muted mb-1">Value Buckets</label>
                <select
                  value={valueBucket}
                  onChange={(e) => { setValueBucket(e.target.value); setPage(1); }}
                  className="w-full text-xs font-mono bg-[#0c0f16] border border-border p-2 rounded"
                >
                  <option value="">All Values</option>
                  {VALUE_BUCKETS.map(vb => (
                    <option key={vb} value={vb}>{vb}</option>
                  ))}
                </select>
              </div>

              {/* Authority */}
              <div>
                <label className="block text-xs font-mono uppercase text-muted mb-1">Issuing Authorities</label>
                <select
                  value={authority}
                  onChange={(e) => { setAuthority(e.target.value); setPage(1); }}
                  className="w-full text-xs font-mono bg-[#0c0f16] border border-border p-2 rounded"
                >
                  <option value="">All Authorities</option>
                  {AUTHORITIES.map(auth => (
                    <option key={auth} value={auth}>{auth.split('(')[0].trim()}</option>
                  ))}
                </select>
              </div>

              {/* Urgency */}
              <div>
                <label className="block text-xs font-mono uppercase text-muted mb-1">Deadline Urgencies</label>
                <select
                  value={urgency}
                  onChange={(e) => { setUrgency(e.target.value); setPage(1); }}
                  className="w-full text-xs font-mono bg-[#0c0f16] border border-border p-2 rounded"
                >
                  <option value="">All Urgencies</option>
                  <option value="red">Urgent (&lt; 7 Days)</option>
                  <option value="amber">Medium (7 - 21 Days)</option>
                  <option value="green">Flexible (&gt; 21 Days)</option>
                </select>
              </div>
            </div>
          </div>
        </aside>

        {/* Tender Feed Cards */}
        <section className="lg:col-span-3 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-lg font-mono font-bold uppercase tracking-wider">
              [ MATCHED TELESCOPE FEED: {totalCount} RECORDS ]
            </h2>
            <button 
              onClick={fetchTenders}
              className="text-muted hover:text-accent font-mono text-xs flex items-center gap-1.5"
            >
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
              Reload
            </button>
          </div>

          {loading && tenders.length === 0 ? (
            <div className="border border-border bg-card p-12 text-center font-mono text-muted uppercase tracking-wider">
              &gt;_ FETCHING TELEMETRY STREAM...
            </div>
          ) : tenders.length === 0 ? (
            <div className="border border-border bg-card p-12 text-center font-mono text-muted uppercase tracking-wider">
              No matching records found. Refine your filters.
            </div>
          ) : (
            <div className="space-y-4">
              {tenders.map((tender) => {
                const isBookmarked = (tender.bookmarks?.length || 0) > 0;
                const bookmarkId = tender.bookmarks?.[0]?.id;

                return (
                  <Link 
                    key={tender.id} 
                    href={`/tenders/${tender.id}`}
                    className="block border border-border bg-card p-4 rounded hover:bg-card-hover hover:border-accent/40 transition group relative"
                  >
                    <div className="flex justify-between items-start gap-4">
                      {/* Left: Metadata and Content */}
                      <div className="space-y-2.5 flex-grow">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-mono font-bold uppercase border border-accent bg-accent/5 px-2 py-0.5 text-accent rounded">
                            {tender.authority.split('(')[1]?.replace(')', '') || 'MANUAL'}
                          </span>
                          <span className="text-[10px] font-mono uppercase bg-border/40 text-foreground/80 px-2 py-0.5 rounded">
                            {tender.work_category}
                          </span>
                          <span className="text-[10px] font-mono uppercase bg-[#1e293b] text-accent px-2 py-0.5 rounded font-bold">
                            {tender.value_bucket}
                          </span>
                        </div>

                        <h3 className="text-sm md:text-base font-bold font-mono group-hover:text-accent transition uppercase leading-snug">
                          {tender.title}
                        </h3>

                        <p className="text-xs text-muted font-mono leading-relaxed line-clamp-2 md:line-clamp-3">
                          {tender.summary}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-mono text-muted">
                          <span>PUBLISHED: {new Date(tender.publish_date).toLocaleDateString()}</span>
                          <span className="hidden sm:inline">|</span>
                          <span className={`inline-flex items-center px-1.5 py-0.5 border rounded ${getUrgencyColor(tender.deadline_urgency)}`}>
                            DEADLINE: {new Date(tender.deadline).toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      {/* Right: Bookmark Button */}
                      <button
                        onClick={(e) => toggleBookmark(e, tender.id, isBookmarked, bookmarkId)}
                        className={`p-2 rounded border border-border bg-background transition self-start ${
                          isBookmarked ? 'text-accent border-accent/40 bg-accent/5' : 'text-muted hover:text-accent hover:border-accent/20'
                        }`}
                      >
                        {isBookmarked ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
                      </button>
                    </div>
                  </Link>
                );
              })}

              {/* Server-Side Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-border pt-4 font-mono text-xs">
                  <button
                    disabled={page <= 1 || loading}
                    onClick={() => setPage(p => p - 1)}
                    className="border border-border px-3 py-1.5 rounded bg-card hover:bg-card-hover disabled:opacity-30 uppercase"
                  >
                    &lt; PREVIOUS
                  </button>
                  <span className="text-muted">
                    PAGE {page} OF {totalPages}
                  </span>
                  <button
                    disabled={page >= totalPages || loading}
                    onClick={() => setPage(p => p + 1)}
                    className="border border-border px-3 py-1.5 rounded bg-card hover:bg-card-hover disabled:opacity-30 uppercase"
                  >
                    NEXT &gt;
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* RLS / AI Honesty Footer */}
      <footer className="border-t border-border bg-card/30 py-4 mt-auto text-center text-[10px] text-muted font-mono">
        <p className="px-4">
          AI assessment based on tender summary. Always verify eligibility in the official tender document before bidding.
        </p>
      </footer>
    </div>
  );
}
