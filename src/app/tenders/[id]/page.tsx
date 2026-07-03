'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { ArrowLeft, Bookmark, BookmarkCheck, Calendar, ExternalLink, FileText, Info, Loader2, ShieldAlert } from 'lucide-react';

interface RawTenderDetails {
  source_tender_id: string;
  source: string;
  emd_amount: number | null;
  estimated_value_text: string | null;
  doc_url: string | null;
  source_url: string | null;
  raw_text: string;
}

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
  eligibility_hints: string[];
  tenders_raw: RawTenderDetails;
  bookmarks?: { id: string }[];
}

export default function TenderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { id } = params;

  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<any>(null);
  const [tender, setTender] = useState<Tender | null>(null);
  const [showRaw, setShowRaw] = useState(false);

  // Verify auth
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push('/login');
      } else {
        setSession(session);
      }
    });
  }, [router]);

  const fetchTenderDetails = useCallback(async () => {
    if (!session || !id) return;
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('tenders')
        .select('*, tenders_raw(*), bookmarks(id)')
        .eq('id', id)
        .single();

      if (error) throw error;
      setTender(data as any);
    } catch (err) {
      console.error('Error fetching tender details:', err);
    } finally {
      setLoading(false);
    }
  }, [session, id]);

  useEffect(() => {
    fetchTenderDetails();
  }, [fetchTenderDetails]);

  const toggleBookmark = async () => {
    if (!session || !tender) return;
    
    const isBookmarked = (tender.bookmarks?.length || 0) > 0;
    const bookmarkId = tender.bookmarks?.[0]?.id;

    try {
      if (isBookmarked && bookmarkId) {
        const { error } = await supabase.from('bookmarks').delete().eq('id', bookmarkId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('bookmarks').insert({
          user_id: session.user.id,
          tender_id: tender.id,
        });
        if (error) throw error;
      }
      fetchTenderDetails();
    } catch (err) {
      console.error('Bookmark error:', err);
    }
  };

  const getUrgencyColor = (urg: string) => {
    switch (urg) {
      case 'red': return 'text-red-400 bg-red-950/30 border-red-800/30';
      case 'amber': return 'text-amber-400 bg-amber-950/30 border-amber-800/30';
      case 'green': return 'text-green-400 bg-green-950/30 border-green-800/30';
      default: return 'text-muted bg-card border-border';
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-background items-center justify-center text-foreground font-mono">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="animate-spin text-accent" size={32} />
          <span>&gt;_ RETRIEVING DECRYPTED DATA PACKETS...</span>
        </div>
      </div>
    );
  }

  if (!tender) {
    return (
      <div className="flex min-h-screen bg-background items-center justify-center text-foreground font-mono p-4">
        <div className="text-center space-y-4">
          <ShieldAlert className="mx-auto text-red-500" size={48} />
          <h2 className="text-xl font-bold uppercase">Tender Record Not Found</h2>
          <p className="text-xs text-muted max-w-sm">
            The requested database record is either offline or the signature could not be verified.
          </p>
          <Link href="/tenders" className="inline-block border border-border px-4 py-2 hover:bg-card-hover text-accent text-xs">
            [ BACK TO FEED ]
          </Link>
        </div>
      </div>
    );
  }

  const isBookmarked = (tender.bookmarks?.length || 0) > 0;

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground font-mono">
      {/* Top Navbar */}
      <header className="border-b border-border bg-card px-4 py-3 sticky top-0 z-10">
        <div className="mx-auto max-w-7xl flex items-center justify-between">
          <Link href="/tenders" className="flex items-center gap-1.5 text-xs text-muted hover:text-accent font-semibold uppercase">
            <ArrowLeft size={14} /> Back to feed
          </Link>
          <span className="text-[10px] text-muted hidden md:inline">
            TENDER_UUID: {tender.id}
          </span>
          <button
            onClick={toggleBookmark}
            className={`flex items-center gap-2 px-3 py-1.5 rounded border text-xs transition ${
              isBookmarked 
                ? 'text-accent border-accent/40 bg-accent/5' 
                : 'text-muted border-border hover:text-accent hover:border-accent/20'
            }`}
          >
            {isBookmarked ? (
              <>
                <BookmarkCheck size={14} /> [ BOOKMARKED ]
              </>
            ) : (
              <>
                <Bookmark size={14} /> [ BOOKMARK ]
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto max-w-4xl w-full flex-grow p-4 md:py-8 space-y-6">
        {/* Core Header Card */}
        <section className="border border-border bg-card p-6 rounded space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[10px] font-bold border border-accent bg-accent/5 px-2.5 py-1 text-accent rounded uppercase">
              SOURCE: {tender.tenders_raw.source.toUpperCase()}
            </span>
            <span className="text-[10px] bg-border/40 text-foreground/80 px-2.5 py-1 rounded uppercase">
              CAT: {tender.work_category}
            </span>
            <span className="text-[10px] bg-[#1e293b] text-accent px-2.5 py-1 rounded font-bold uppercase">
              EST. VALUE: {tender.value_bucket}
            </span>
          </div>

          <h1 className="text-lg md:text-2xl font-bold uppercase text-white leading-snug">
            {tender.title}
          </h1>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-border/60 text-xs">
            <div className="space-y-2">
              <div>
                <span className="text-muted uppercase">Authority:</span>
                <p className="text-white mt-0.5">{tender.authority}</p>
              </div>
              <div>
                <span className="text-muted uppercase">Tender Specification ID:</span>
                <p className="text-white mt-0.5">{tender.tenders_raw.source_tender_id}</p>
              </div>
            </div>
            
            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <Calendar size={14} className="text-muted mt-0.5" />
                <div>
                  <span className="text-muted uppercase">Publish Date:</span>
                  <p className="text-white mt-0.5">{new Date(tender.publish_date).toLocaleDateString()}</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Calendar size={14} className="text-muted mt-0.5" />
                <div>
                  <span className="text-muted uppercase">Closing Deadline:</span>
                  <p className={`mt-0.5 font-bold border-l-2 pl-2 ${getUrgencyColor(tender.deadline_urgency)}`}>
                    {new Date(tender.deadline).toLocaleDateString()} ({tender.deadline_urgency === 'red' ? 'URGENT' : tender.deadline_urgency === 'amber' ? 'CLOSING SOON' : 'FLEXIBLE'})
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* AI Summarized Brief */}
        <section className="border border-border bg-card p-6 rounded space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-accent flex items-center gap-1.5">
            <Info size={14} /> AI Plain-Language Summary
          </h2>
          <p className="text-sm leading-relaxed text-foreground">
            {tender.summary}
          </p>
        </section>

        {/* AI Eligibility Hints Checklist */}
        <section className="border border-border bg-card p-6 rounded space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-accent flex items-center gap-1.5">
            <FileText size={14} /> AI Eligibility & Checklist Hints
          </h2>
          
          {tender.eligibility_hints.length === 0 ? (
            <p className="text-xs text-muted uppercase">
              No eligibility requirements extracted from tender summary. Refer to the raw document.
            </p>
          ) : (
            <ul className="space-y-2">
              {tender.eligibility_hints.map((hint, idx) => (
                <li key={idx} className="text-sm flex items-start gap-2.5">
                  <span className="text-accent mt-0.5">&gt;</span>
                  <span>{hint}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Financial & Document Meta */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-border bg-card p-5 rounded space-y-3">
            <h3 className="text-xs font-bold uppercase text-muted">Financial Data</h3>
            <div className="space-y-1.5 text-xs">
              <div>
                <span className="text-muted">EMD Deposit Required:</span>
                <p className="text-white mt-0.5 font-bold text-sm">
                  {tender.tenders_raw.emd_amount 
                    ? `₹ ${tender.tenders_raw.emd_amount.toLocaleString('en-IN')}` 
                    : 'N/A / Refer to document'}
                </p>
              </div>
              <div>
                <span className="text-muted">Value text (scraped):</span>
                <p className="text-white mt-0.5">
                  {tender.tenders_raw.estimated_value_text || 'Refer to documentation'}
                </p>
              </div>
            </div>
          </div>

          <div className="border border-border bg-card p-5 rounded space-y-4 flex flex-col justify-between">
            <div>
              <h3 className="text-xs font-bold uppercase text-muted mb-2">Source Credentials</h3>
              <p className="text-xs text-muted leading-relaxed">
                Tender telemetry captured from portal. Double-check updates on the live website before planning submission.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {tender.tenders_raw.doc_url && (
                <a 
                  href={tender.tenders_raw.doc_url} 
                  target="_blank" 
                  rel="noreferrer"
                  className="flex items-center gap-1 bg-accent text-background px-3 py-1.5 rounded font-bold hover:bg-accent-hover transition uppercase"
                >
                  Document URL <ExternalLink size={12} />
                </a>
              )}
              {tender.tenders_raw.source_url && (
                <a 
                  href={tender.tenders_raw.source_url} 
                  target="_blank" 
                  rel="noreferrer"
                  className="flex items-center gap-1 border border-border bg-background text-foreground px-3 py-1.5 rounded hover:text-accent hover:border-accent/40 transition uppercase"
                >
                  Portal Link <ExternalLink size={12} />
                </a>
              )}
            </div>
          </div>
        </section>

        {/* AI Honesty Warning Banner */}
        <section className="border border-red-500/20 bg-red-950/20 p-4 rounded text-xs text-red-400 flex items-start gap-3">
          <ShieldAlert size={16} className="mt-0.5 flex-shrink-0" />
          <p className="leading-relaxed">
            <strong>AI Assessment Notice:</strong> Assessment based on automated tender summary. Always verify eligibility, specifications, and submission guidelines in the official tender document before bidding.
          </p>
        </section>

        {/* Collapsible Raw Text Console */}
        <section className="border border-border bg-card rounded overflow-hidden">
          <button 
            onClick={() => setShowRaw(!showRaw)}
            className="w-full text-left px-5 py-3 text-xs text-muted hover:text-foreground font-semibold uppercase flex items-center justify-between bg-card-hover border-b border-border"
          >
            <span>{showRaw ? '[ HIDE RAW INGESTED DATALOGS ]' : '[ SHOW RAW INGESTED DATALOGS ]'}</span>
            <span>{showRaw ? '▲' : '▼'}</span>
          </button>
          {showRaw && (
            <div className="p-4 bg-black text-[10px] text-green-500 font-mono overflow-auto max-h-96 whitespace-pre-wrap leading-relaxed select-all">
              {tender.tenders_raw.raw_text}
            </div>
          )}
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card/30 py-4 text-center text-[10px] text-muted">
        <p>© ENERTENDER ANALYTICS TERMINAL</p>
      </footer>
    </div>
  );
}
