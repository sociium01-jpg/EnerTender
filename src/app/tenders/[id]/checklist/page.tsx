'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { 
  ArrowLeft, 
  CheckSquare, 
  Square, 
  Printer, 
  FileText, 
  Loader2, 
  ShieldAlert, 
  Calendar, 
  AlertTriangle, 
  DollarSign 
} from 'lucide-react';

interface DocumentItem {
  name: string;
  why: string;
  typically_sourced_from: string;
}

interface FinancialItem {
  name: string;
  amount: string;
  mode: string;
}

interface TimelineItem {
  task: string;
  days_before_deadline: number;
}

interface Checklist {
  id: string;
  items: {
    documents_required: DocumentItem[];
    forms_to_fill: string[];
    financial_instruments: FinancialItem[];
  };
  red_flags: string[];
  timeline: TimelineItem[];
  progress: string[]; // List of checked item IDs
}

interface Tender {
  id: string;
  title: string;
  authority: string;
  deadline: string;
}

export default function ChecklistPage() {
  const params = useParams();
  const router = useRouter();
  const { id } = params;

  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<any>(null);
  const [tender, setTender] = useState<Tender | null>(null);
  const [checklist, setChecklist] = useState<Checklist | null>(null);
  const [progress, setProgress] = useState<string[]>([]);
  const [updating, setUpdating] = useState(false);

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

  // 2. Fetch checklist and tender details
  const fetchChecklistData = useCallback(async () => {
    if (!session || !id) return;
    setLoading(true);

    try {
      // Fetch tender basic details
      const { data: tenderData, error: tenderErr } = await supabase
        .from('tenders')
        .select('id, title, authority, deadline')
        .eq('id', id)
        .single();

      if (tenderErr) throw tenderErr;
      setTender(tenderData);

      // Fetch checklist details
      const { data: checklistData, error: checklistErr } = await supabase
        .from('checklists')
        .select('*')
        .eq('tender_id', id)
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (checklistErr) throw checklistErr;
      setChecklist(checklistData);
      setProgress(checklistData?.progress || []);

    } catch (err) {
      console.error('Error fetching checklist details:', err);
    } finally {
      setLoading(false);
    }
  }, [session, id]);

  useEffect(() => {
    fetchChecklistData();
  }, [fetchChecklistData]);

  // 3. Handle item check toggling
  const handleToggleItem = async (itemId: string) => {
    if (!session || !checklist || updating) return;
    setUpdating(true);

    const nextProgress = progress.includes(itemId)
      ? progress.filter(id => id !== itemId)
      : [...progress, itemId];

    setProgress(nextProgress);

    try {
      const { error } = await supabase
        .from('checklists')
        .update({
          progress: nextProgress,
        })
        .eq('id', checklist.id);

      if (error) throw error;
    } catch (err) {
      console.error('Error updating progress in DB:', err);
      // Rollback UI state on failure
      setProgress(progress);
    } finally {
      setUpdating(false);
    }
  };

  // 4. Calculate progress percentages
  const getProgressStats = () => {
    if (!checklist) return { total: 0, checked: 0, pct: 0 };
    
    const docsCount = checklist.items.documents_required?.length || 0;
    const formsCount = checklist.items.forms_to_fill?.length || 0;
    const finsCount = checklist.items.financial_instruments?.length || 0;
    
    const total = docsCount + formsCount + finsCount;
    const checked = progress.length;
    const pct = total > 0 ? Math.round((checked / total) * 100) : 0;

    return { total, checked, pct };
  };

  const printChecklist = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-background items-center justify-center text-foreground font-mono">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="animate-spin text-accent" size={32} />
          <span>&gt;_ OPENING COMPLIANCE CHECKLIST PORT...</span>
        </div>
      </div>
    );
  }

  if (!tender || !checklist) {
    return (
      <div className="flex min-h-screen bg-background items-center justify-center text-foreground font-mono p-4">
        <div className="text-center space-y-4">
          <ShieldAlert className="mx-auto text-red-500" size={48} />
          <h2 className="text-xl font-bold uppercase">Checklist Not Generated</h2>
          <p className="text-xs text-muted max-w-sm">
            Go back to the tender details page and click &quot;Generate Pre-Qual Checklist&quot;.
          </p>
          <Link href={`/tenders/${id}`} className="inline-block border border-border px-4 py-2 hover:bg-card-hover text-accent text-xs">
            [ VIEW TENDER DETAILS ]
          </Link>
        </div>
      </div>
    );
  }

  const { documents_required = [], forms_to_fill = [], financial_instruments = [] } = checklist.items;
  const { total, checked, pct } = getProgressStats();

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground font-mono">
      
      {/* Top Navbar - Hide during print */}
      <header className="border-b border-border bg-card px-4 py-3 sticky top-0 z-10 no-print">
        <div className="mx-auto max-w-7xl flex items-center justify-between">
          <Link href={`/tenders/${tender.id}`} className="flex items-center gap-1.5 text-xs text-muted hover:text-accent font-semibold uppercase">
            <ArrowLeft size={14} /> Back to details
          </Link>
          <span className="text-xs font-bold text-accent uppercase">
            &gt;_ Compliance Checklist Console
          </span>
          <button
            onClick={printChecklist}
            className="flex items-center gap-1.5 bg-accent text-background px-3 py-1.5 rounded text-xs font-bold uppercase hover:bg-accent-hover transition"
          >
            <Printer size={12} /> [ PRINT CHECKLIST ]
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto max-w-4xl w-full flex-grow p-4 md:py-8 space-y-6 print-container">
        
        {/* Printable Header Details (Visible when printed, styled in print styles below) */}
        <section className="hidden print:block border-b border-black pb-4 mb-4">
          <h1 className="text-xl font-bold uppercase text-black font-sans">ENERTENDER PRE-QUALIFICATION COMPLIANCE CHECKLIST</h1>
          <p className="text-xs text-black mt-2"><strong>TENDER:</strong> {tender.title}</p>
          <p className="text-xs text-black"><strong>AUTHORITY:</strong> {tender.authority}</p>
          <p className="text-xs text-black"><strong>SUBMISSION DEADLINE:</strong> {new Date(tender.deadline).toLocaleDateString()}</p>
          <p className="text-xs text-black"><strong>COMPLIANCE PROGRESS:</strong> {checked} of {total} items verified ({pct}%)</p>
        </section>

        {/* Screen Header Info Block - Hide during print */}
        <section className="border border-border bg-card p-5 rounded space-y-3 no-print">
          <span className="text-[10px] text-muted uppercase">Interactive checklist for</span>
          <h2 className="text-base md:text-lg font-bold text-white uppercase">{tender.title}</h2>
          <p className="text-xs text-muted font-bold">DEADLINE: {new Date(tender.deadline).toLocaleDateString()}</p>
        </section>

        {/* Progress Tracker bar */}
        <section className="border border-border bg-card p-4 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-4 print-card print:border-black print:text-black">
          <div className="space-y-1">
            <span className="text-[10px] text-muted uppercase print:text-black">Verification status</span>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold text-white print:text-black">{pct}%</span>
              <span className="text-xs text-muted font-bold print:text-black">
                ({checked} of {total} checked items)
              </span>
            </div>
          </div>
          <div className="flex-grow max-w-md h-2 bg-background border border-border rounded overflow-hidden print:border-black">
            <div 
              className="h-full bg-success transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </section>

        {/* Dynamic Checklist Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          
          {/* Main items: Documents + Forms + Financials */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Documents section */}
            <section className="border border-border bg-card p-5 rounded space-y-4 print-card print:border-black print:text-black">
              <h3 className="text-sm font-bold uppercase text-accent border-b border-border pb-2 flex items-center gap-1.5 print:text-black print:border-black">
                <FileText size={16} /> Required Documents checklist
              </h3>
              
              {documents_required.length === 0 ? (
                <p className="text-xs text-muted italic print:text-black">No specific documents identified.</p>
              ) : (
                <div className="space-y-3 text-xs">
                  {documents_required.map((doc, idx) => {
                    const id = `doc-${idx}`;
                    const checked = progress.includes(id);
                    return (
                      <div 
                        key={id}
                        onClick={() => handleToggleItem(id)}
                        className={`flex items-start gap-3 p-2.5 rounded border transition cursor-pointer ${
                          checked 
                            ? 'border-success/30 bg-success/5 text-foreground print:bg-white print:border-black' 
                            : 'border-border bg-background/50 text-foreground hover:border-accent/20 print:bg-white print:border-black'
                        }`}
                      >
                        <button className="mt-0.5 text-success flex-shrink-0 no-print">
                          {checked ? <CheckSquare size={16} /> : <Square size={16} />}
                        </button>
                        <span className="hidden print:inline-block mr-2 text-black font-bold">
                          {checked ? '[X]' : '[ ]'}
                        </span>
                        
                        <div className="space-y-1">
                          <h4 className="font-bold text-white print:text-black">{doc.name}</h4>
                          <p className="text-muted leading-relaxed print:text-black"><strong>Why:</strong> {doc.why}</p>
                          <p className="text-[10px] text-accent print:text-black"><strong>Source:</strong> {doc.typically_sourced_from}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Forms section */}
            <section className="border border-border bg-card p-5 rounded space-y-4 print-card print:border-black print:text-black">
              <h3 className="text-sm font-bold uppercase text-accent border-b border-border pb-2 flex items-center gap-1.5 print:text-black print:border-black">
                <CheckSquare size={16} /> Standard Schedules & Forms to Complete
              </h3>
              
              {forms_to_fill.length === 0 ? (
                <p className="text-xs text-muted italic print:text-black">No specific schedules identified.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {forms_to_fill.map((form, idx) => {
                    const id = `form-${idx}`;
                    const checked = progress.includes(id);
                    return (
                      <div 
                        key={id}
                        onClick={() => handleToggleItem(id)}
                        className={`flex items-center gap-3 p-2 rounded border transition cursor-pointer ${
                          checked 
                            ? 'border-success/30 bg-success/5 text-foreground print:bg-white print:border-black' 
                            : 'border-border bg-background/50 text-foreground hover:border-accent/20 print:bg-white print:border-black'
                        }`}
                      >
                        <button className="text-success flex-shrink-0 no-print">
                          {checked ? <CheckSquare size={16} /> : <Square size={16} />}
                        </button>
                        <span className="hidden print:inline-block mr-2 text-black font-bold">
                          {checked ? '[X]' : '[ ]'}
                        </span>
                        
                        <span className="text-white print:text-black">{form}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Financial Instruments section */}
            <section className="border border-border bg-card p-5 rounded space-y-4 print-card print:border-black print:text-black">
              <h3 className="text-sm font-bold uppercase text-accent border-b border-border pb-2 flex items-center gap-1.5 print:text-black print:border-black">
                <DollarSign size={16} /> Bid Guarantees & Deposits (EMD)
              </h3>
              
              {financial_instruments.length === 0 ? (
                <p className="text-xs text-muted italic print:text-black">No specific financial conditions detected in brief.</p>
              ) : (
                <div className="space-y-3 text-xs">
                  {financial_instruments.map((fin, idx) => {
                    const id = `fin-${idx}`;
                    const checked = progress.includes(id);
                    return (
                      <div 
                        key={id}
                        onClick={() => handleToggleItem(id)}
                        className={`flex items-start gap-3 p-2.5 rounded border transition cursor-pointer ${
                          checked 
                            ? 'border-success/30 bg-success/5 text-foreground print:bg-white print:border-black' 
                            : 'border-border bg-background/50 text-foreground hover:border-accent/20 print:bg-white print:border-black'
                        }`}
                      >
                        <button className="mt-0.5 text-success flex-shrink-0 no-print">
                          {checked ? <CheckSquare size={16} /> : <Square size={16} />}
                        </button>
                        <span className="hidden print:inline-block mr-2 text-black font-bold">
                          {checked ? '[X]' : '[ ]'}
                        </span>

                        <div className="space-y-1">
                          <h4 className="font-bold text-white print:text-black">{fin.name}</h4>
                          <p className="text-muted print:text-black"><strong>Required Amount:</strong> {fin.amount}</p>
                          <p className="text-[10px] text-accent print:text-black"><strong>Mode:</strong> {fin.mode}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Right column: Timeline + Red Flags */}
          <div className="space-y-6">
            
            {/* Countdown / Timeline */}
            <section className="border border-border bg-card p-5 rounded space-y-4 print-card print:border-black print:text-black">
              <h3 className="text-sm font-bold uppercase text-accent border-b border-border pb-2 flex items-center gap-1.5 print:text-black print:border-black">
                <Calendar size={16} /> Backwards Bid Timeline
              </h3>
              
              {checklist.timeline.length === 0 ? (
                <p className="text-xs text-muted italic print:text-black">No specific timeline points extracted.</p>
              ) : (
                <div className="space-y-4 relative pl-4 border-l border-border/80 print:border-black">
                  {checklist.timeline
                    .sort((a, b) => b.days_before_deadline - a.days_before_deadline)
                    .map((item, idx) => (
                      <div key={idx} className="relative text-xs">
                        {/* Timeline Node Point */}
                        <div className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full border border-accent bg-background print:border-black print:bg-black" />
                        
                        <span className="text-[10px] text-accent font-bold uppercase print:text-black">
                          {item.days_before_deadline} Days Before Deadline
                        </span>
                        <p className="text-white print:text-black font-semibold mt-0.5">{item.task}</p>
                      </div>
                    ))}
                </div>
              )}
            </section>

            {/* Red Flags section */}
            <section className="border border-border bg-card p-5 rounded space-y-4 print-card print:border-black print:text-black">
              <h3 className="text-sm font-bold uppercase text-accent border-b border-border pb-2 flex items-center gap-1.5 print:text-black print:border-black">
                <AlertTriangle size={16} /> Compliance Red Flags
              </h3>
              
              {checklist.red_flags.length === 0 ? (
                <p className="text-xs text-muted italic print:text-black">No severe red flags noted in summary.</p>
              ) : (
                <ul className="space-y-2.5 text-xs">
                  {checklist.red_flags.map((flag, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-foreground">
                      <AlertTriangle size={12} className="text-red-400 mt-0.5 flex-shrink-0" />
                      <span>{flag}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </main>

      {/* RLS / AI Honesty Footer - Hide on print */}
      <footer className="border-t border-border bg-card/30 py-4 mt-auto text-center text-[10px] text-muted no-print">
        <p>AI assessment based on tender summary. Double-check official portals for amendments.</p>
      </footer>

      {/* Global CSS Print overrides style blocks */}
      <style jsx global>{`
        @media print {
          body, html {
            background-color: white !important;
            color: black !important;
            font-family: ui-sans-serif, system-ui, sans-serif !important;
          }
          .no-print {
            display: none !important;
          }
          .print-container {
            max-width: 100% !important;
            width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .print-card {
            background: white !important;
            border: 1px solid #000 !important;
            color: black !important;
            border-radius: 0 !important;
          }
          .print-card h3, .print-card span, .print-card p, .print-card h4 {
            color: black !important;
          }
          .print-card div {
            border-color: #000 !important;
          }
        }
      `}</style>
    </div>
  );
}
