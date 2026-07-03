'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import UpgradeModal from '@/app/components/UpgradeModal';
import { 
  ArrowLeft, 
  Bookmark, 
  BookmarkCheck, 
  Calendar, 
  ExternalLink, 
  FileText, 
  Info, 
  Loader2, 
  ShieldAlert, 
  CheckCircle, 
  AlertTriangle, 
  HelpCircle, 
  Printer,
  Cpu,
  Sparkles
} from 'lucide-react';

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
}

interface FitScore {
  id: string;
  score: number;
  verdict: "Strong fit" | "Likely eligible" | "Borderline" | "Not eligible";
  reasons_for: string[];
  reasons_against: string[];
  missing_info: string[];
  confidence: "high" | "medium" | "low";
  profile_version: number;
}

export default function TenderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { id } = params;

  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<any>(null);
  const [tender, setTender] = useState<Tender | null>(null);
  const [profile, setProfile] = useState<any>(null);
  const [fitScore, setFitScore] = useState<FitScore | null>(null);
  const [hasChecklist, setHasChecklist] = useState(false);
  const [generatingChecklist, setGeneratingChecklist] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [bookmarkId, setBookmarkId] = useState<string | null>(null);
  const [showRaw, setShowRaw] = useState(false);

  // Upgrade limits modal
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);
  const [upgradeDescription, setUpgradeDescription] = useState('');

  // 1. Session verification
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push('/login');
      } else {
        setSession(session);
      }
    });
  }, [router]);

  // 2. Fetch tender details, profile version, active fit score, and checklist presence
  const fetchTenderDetails = useCallback(async () => {
    if (!session || !id) return;
    setLoading(true);

    try {
      // A. Fetch tender
      const { data: tenderData, error: tenderErr } = await supabase
        .from('tenders')
        .select('*, tenders_raw(*)')
        .eq('id', id)
        .single();

      if (tenderErr) throw tenderErr;
      setTender(tenderData as any);

      // B. Fetch bookmark status
      const { data: bookmarkData } = await supabase
        .from('bookmarks')
        .select('id')
        .eq('tender_id', id)
        .eq('user_id', session.user.id)
        .maybeSingle();

      setIsBookmarked(!!bookmarkData);
      setBookmarkId(bookmarkData?.id || null);

      // C. Fetch profile
      const { data: profileData, error: profileErr } = await supabase
        .from('company_profiles')
        .select('*')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (profileErr) throw profileErr;
      setProfile(profileData);

      if (profileData) {
        // D. Fetch fit score matching profile version
        const { data: scoreData, error: scoreErr } = await supabase
          .from('fit_scores')
          .select('*')
          .eq('tender_id', id)
          .eq('user_id', session.user.id)
          .eq('profile_version', profileData.profile_version)
          .maybeSingle();

        if (scoreErr) throw scoreErr;
        setFitScore(scoreData as FitScore | null);
      }

      // E. Check if checklist already exists
      const { data: checklistData } = await supabase
        .from('checklists')
        .select('id')
        .eq('tender_id', id)
        .eq('user_id', session.user.id)
        .maybeSingle();

      setHasChecklist(!!checklistData);

    } catch (err) {
      console.error('Error fetching tender detail telemetry:', err);
    } finally {
      setLoading(false);
    }
  }, [session, id]);

  useEffect(() => {
    fetchTenderDetails();
  }, [fetchTenderDetails]);

  // 3. Toggles bookmarks
  const toggleBookmark = async () => {
    if (!session || !tender) return;

    try {
      if (isBookmarked && bookmarkId) {
        const { error } = await supabase.from('bookmarks').delete().eq('id', bookmarkId);
        if (error) throw error;
        setIsBookmarked(false);
        setBookmarkId(null);
      } else {
        const { data, error } = await supabase.from('bookmarks').insert({
          user_id: session.user.id,
          tender_id: tender.id,
        }).select().single();
        if (error) throw error;
        setIsBookmarked(true);
        setBookmarkId(data.id);
      }
    } catch (err) {
      console.error('Bookmark error:', err);
    }
  };

  // 4. Generate Pre-Qual Checklist
  const handleGenerateChecklist = async () => {
    if (!session || !tender) return;
    setGeneratingChecklist(true);

    try {
      const response = await fetch('/api/checklists', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ tenderId: tender.id }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.error === 'limit_reached') {
          setUpgradeDescription(data.message);
          setIsUpgradeOpen(true);
        } else {
          alert(`Checklist generation failed: ${data.message || data.error}`);
        }
      } else {
        alert('Pre-qualification checklist generated successfully!');
        router.push(`/tenders/${tender.id}/checklist`);
      }
    } catch (err: any) {
      alert(`Network error generating checklist: ${err.message || String(err)}`);
    } finally {
      setGeneratingChecklist(false);
    }
  };

  // Nudge mappings to Profile Step indices
  const getProfileStepLink = (text: string): number => {
    const lower = text.toLowerCase();
    if (lower.includes('turnover') || lower.includes('worth') || lower.includes('fy1') || lower.includes('fy2')) {
      return 2;
    }
    if (lower.includes('category') || lower.includes('states serviceable') || lower.includes('serviceable states') || lower.includes('states') || lower.includes('project value')) {
      return 3;
    }
    if (lower.includes('license') || lower.includes('iso') || lower.includes('mnre') || lower.includes('gst') || lower.includes('epf') || lower.includes('esi') || lower.includes('past projects') || lower.includes('government client')) {
      return 4;
    }
    return 1;
  };

  const getUrgencyColor = (urg: string) => {
    switch (urg) {
      case 'red': return 'text-red-400 bg-red-950/30 border-red-800/30';
      case 'amber': return 'text-amber-400 bg-amber-950/30 border-amber-800/30';
      case 'green': return 'text-green-400 bg-green-950/30 border-green-800/30';
      default: return 'text-muted bg-card border-border';
    }
  };

  const getVerdictColor = (verd: string) => {
    switch (verd) {
      case 'Strong fit': return 'text-success border-success bg-green-950/20';
      case 'Likely eligible': return 'text-success border-success/60 bg-green-950/10';
      case 'Borderline': return 'text-warning border-warning bg-amber-950/20';
      case 'Not eligible': return 'text-danger border-danger bg-red-950/20';
      default: return 'text-muted border-border bg-card';
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-background items-center justify-center text-foreground font-mono">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="animate-spin text-accent" size={32} />
          <span>&gt;_ OPENING TELEMETRY DETAILS PANEL...</span>
        </div>
      </div>
    );
  }

  if (!tender) {
    return (
      <div className="flex min-h-screen bg-background items-center justify-center text-foreground font-mono p-4">
        <div className="text-center space-y-4">
          <ShieldAlert className="mx-auto text-red-500" size={48} />
          <h2 className="text-xl font-bold uppercase">Record Offline</h2>
          <Link href="/tenders" className="inline-block border border-border px-4 py-2 hover:bg-card-hover text-accent text-xs">
            [ BACK TO FEED ]
          </Link>
        </div>
      </div>
    );
  }

  // Borderline, Likely eligible, Strong fit qualify for checklist buttons
  const qualifiesForChecklist = fitScore && fitScore.verdict !== 'Not eligible';

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground font-mono">
      {/* Top Navbar */}
      <header className="border-b border-border bg-card px-4 py-3 sticky top-0 z-10">
        <div className="mx-auto max-w-7xl flex items-center justify-between">
          <Link href="/tenders" className="flex items-center gap-1.5 text-xs text-muted hover:text-accent font-semibold uppercase">
            <ArrowLeft size={14} /> Back to dashboard
          </Link>
          <span className="text-[10px] text-muted hidden md:inline">
            TENDER_ID: {tender.id}
          </span>
          <div className="flex items-center gap-2">
            {hasChecklist && (
              <Link
                href={`/tenders/${tender.id}/checklist`}
                className="flex items-center gap-1 bg-success/20 hover:bg-success text-success hover:text-background px-3 py-1.5 rounded border border-success/30 text-xs font-bold uppercase transition"
              >
                <Printer size={12} /> [ Print Checklist ]
              </Link>
            )}
            <button
              onClick={toggleBookmark}
              className={`flex items-center gap-2 px-3 py-1.5 rounded border text-xs transition ${
                isBookmarked 
                  ? 'text-accent border-accent/40 bg-accent/5' 
                  : 'text-muted border-border hover:text-accent hover:border-accent/20'
              }`}
            >
              {isBookmarked ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
              {isBookmarked ? '[ BOOKMARKED ]' : '[ BOOKMARK ]'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto max-w-4xl w-full flex-grow p-4 md:py-8 space-y-6">
        
        {/* Core Header Card */}
        <section className="border border-border bg-card p-6 rounded space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[10px] font-bold border border-accent bg-accent/5 px-2.5 py-1 text-accent rounded uppercase">
              {tender.tenders_raw.source.toUpperCase()}
            </span>
            <span className="text-[10px] bg-border/40 text-foreground/80 px-2.5 py-1 rounded uppercase">
              {tender.work_category}
            </span>
            <span className="text-[10px] bg-[#1e293b] text-accent px-2.5 py-1 rounded font-bold uppercase">
              {tender.value_bucket}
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
                    {new Date(tender.deadline).toLocaleDateString()}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* STAGE 2: AI FIT-SCORING PANEL */}
        {profile ? (
          fitScore ? (
            <section className="border border-border bg-card rounded overflow-hidden">
              <div className="border-b border-border bg-card-hover px-5 py-3 flex justify-between items-center">
                <span className="text-xs font-bold text-accent uppercase flex items-center gap-1.5">
                  <Cpu size={14} /> AI Fit Evaluation Telemetry (Profile V{fitScore.profile_version})
                </span>
                <span className={`text-[10px] font-bold border px-2 py-0.5 rounded ${getVerdictColor(fitScore.verdict)}`}>
                  {fitScore.score}% — {fitScore.verdict}
                </span>
              </div>

              <div className="p-6 space-y-6">
                
                {/* Reasons Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                  
                  {/* Reasons For */}
                  <div className="space-y-2.5">
                    <span className="font-bold text-success uppercase block border-b border-success/20 pb-1">
                      + Positive Eligibility Factors
                    </span>
                    {fitScore.reasons_for.length === 0 ? (
                      <p className="text-muted italic">No specific positive matches detected.</p>
                    ) : (
                      <ul className="space-y-2">
                        {fitScore.reasons_for.map((r, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-foreground">
                            <CheckCircle size={12} className="text-success mt-0.5 flex-shrink-0" />
                            <span>{r}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Reasons Against */}
                  <div className="space-y-2.5">
                    <span className="font-bold text-red-400 uppercase block border-b border-red-500/20 pb-1">
                      - Eligibility Gaps & Risks
                    </span>
                    {fitScore.reasons_against.length === 0 ? (
                      <p className="text-muted italic">No critical disqualifiers detected in summary.</p>
                    ) : (
                      <ul className="space-y-2">
                        {fitScore.reasons_against.map((r, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-foreground">
                            <AlertTriangle size={12} className="text-red-400 mt-0.5 flex-shrink-0" />
                            <span>{r}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Missing Info / Nudge lists */}
                {fitScore.missing_info.length > 0 && (
                  <div className="border border-border/80 bg-background p-4 rounded text-xs space-y-2.5">
                    <span className="font-bold text-accent uppercase block border-b border-border/40 pb-1 flex items-center gap-1.5">
                      <HelpCircle size={12} /> Profile Improvement Nudges
                    </span>
                    <p className="text-muted leading-relaxed">
                      We found missing parameters during evaluation. Fill out these details in your Profile Wizard to improve accuracy:
                    </p>
                    <ul className="space-y-2">
                      {fitScore.missing_info.map((info, idx) => {
                        const step = getProfileStepLink(info);
                        return (
                          <li key={idx} className="flex items-start justify-between gap-4 border-b border-border/40 pb-1.5 last:border-b-0 last:pb-0">
                            <span className="text-foreground">{info}</span>
                            <Link 
                              href={`/profile?step=${step}`}
                              className="text-[10px] text-accent hover:underline flex-shrink-0 font-bold"
                            >
                              [ Edit Step {step} ]
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                {/* Checklist trigger buttons */}
                {qualifiesForChecklist && (
                  <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-4 flex-wrap">
                    <p className="text-[10px] text-muted max-w-md">
                      This tender qualifies for pre-qualification checklist assembly. Assemble compliance requirements checklist.
                    </p>
                    {hasChecklist ? (
                      <Link
                        href={`/tenders/${tender.id}/checklist`}
                        className="bg-success text-background px-4 py-2 rounded text-xs font-bold uppercase hover:bg-success/90 transition flex items-center gap-1"
                      >
                        <FileText size={12} /> View Pre-Qual Checklist
                      </Link>
                    ) : (
                      <button
                        disabled={generatingChecklist}
                        onClick={handleGenerateChecklist}
                        className="bg-accent text-background px-4 py-2 rounded text-xs font-bold uppercase hover:bg-accent-hover transition flex items-center gap-1 disabled:opacity-50"
                      >
                        {generatingChecklist ? (
                          <>
                            <Loader2 className="animate-spin" size={12} /> Assembling...
                          </>
                        ) : (
                          <>
                            <Sparkles size={12} /> Generate Pre-Qual Checklist
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}

              </div>
            </section>
          ) : (
            <div className="border border-border bg-card p-5 rounded text-center text-xs text-muted font-mono uppercase space-y-2">
              <p>Tender fit has not been scored against current profile version {profile.profile_version}.</p>
              <Link href="/tenders" className="inline-block text-accent hover:underline">
                [ Go back to matches feed to run scan ]
              </Link>
            </div>
          )
        ) : (
          <div className="border border-amber-500/20 bg-amber-950/10 p-5 rounded text-xs text-amber-400 flex flex-col sm:flex-row justify-between items-center gap-3">
            <p className="leading-relaxed">
              <strong>Profile Configuration Offline:</strong> Establish your company profile details to activate AI-powered fit-scoring analysis and pre-qualification checklists.
            </p>
            <Link 
              href="/profile" 
              className="bg-amber-400 text-background px-4 py-1.5 rounded font-bold uppercase text-[10px] hover:bg-amber-500 transition flex-shrink-0"
            >
              Configure Profile
            </Link>
          </div>
        )}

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

      {/* Upgrade Limit Modal */}
      <UpgradeModal
        isOpen={isUpgradeOpen}
        onClose={() => setIsUpgradeOpen(false)}
        title="CHECKLIST LIMIT EXHAUSTED"
        description={upgradeDescription || "You have reached your free monthly checklist generation limit (2 checklists). Upgrade to Pro to compile unlimited requirements checklists."}
      />
    </div>
  );
}
