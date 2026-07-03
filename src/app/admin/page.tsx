'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { 
  AlertTriangle, 
  ArrowLeft, 
  Coins, 
  Database, 
  HelpCircle, 
  Loader2, 
  Play, 
  PlusCircle, 
  RefreshCw, 
  Settings, 
  ShieldAlert, 
  TrendingUp 
} from 'lucide-react';

interface ScraperRun {
  id: string;
  source: string;
  ran_at: string;
  tenders_found: number;
  new_tenders: number;
  status: string;
  error_text: string | null;
}

interface FailedTender {
  id: string;
  raw_id: string;
  title: string;
  authority: string;
  summary: string;
}

interface AiUsageRecord {
  id: string;
  model: string;
  purpose: string;
  tokens_in: number;
  tokens_out: number;
  est_cost_inr: number;
  created_at: string;
}

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [scraperRuns, setScraperRuns] = useState<ScraperRun[]>([]);
  const [failedTenders, setFailedTenders] = useState<FailedTender[]>([]);
  const [aiUsage, setAiUsage] = useState<AiUsageRecord[]>([]);
  const [metrics, setMetrics] = useState({
    mrr: 0,
    activePro: 0,
    activeTeam: 0,
    activeFree: 0,
    digestsSent7d: 0,
    claudeCostPerActive: 0,
    scraperRuns7d: 0,
    scraperFailures7d: 0
  });

  // Telemetry triggers loading states
  const [triggeringScraper, setTriggeringScraper] = useState<Record<string, boolean>>({});
  const [triggeringSummarize, setTriggeringSummarize] = useState(false);
  const [reprocessingTender, setReprocessingTender] = useState<Record<string, boolean>>({});
  const [seeding, setSeeding] = useState(false);

  // Trigger seeding
  const handleSeedTenders = async () => {
    if (!confirm('Are you sure you want to seed 15 realistic energy tenders? This will update the database.')) return;
    setSeeding(true);
    try {
      const response = await fetch('/api/admin/seed');
      const data = await response.json();
      if (!response.ok) {
        alert(`Seeding failed: ${data.error || 'Unknown error'}`);
      } else {
        alert(`Successfully seeded ${data.seeded_count} tenders!`);
      }
      fetchDashboardData();
    } catch (err: any) {
      alert(`Network error during seeding: ${err.message || String(err)}`);
    } finally {
      setSeeding(false);
    }
  };

  // Manual Form State
  const [manualTitle, setManualTitle] = useState('');
  const [manualAuthority, setManualAuthority] = useState('');
  const [manualDeadline, setManualDeadline] = useState('');
  const [manualDocUrl, setManualDocUrl] = useState('');
  const [manualRawText, setManualRawText] = useState('');
  const [manualSubmitting, setManualSubmitting] = useState(false);
  const [manualMessage, setManualMessage] = useState<string | null>(null);
  const [manualError, setManualError] = useState<string | null>(null);

  // Fetch dashboard metrics
  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Fetch last 15 scraper runs
      const { data: runs, error: runsErr } = await supabase
        .from('scraper_runs')
        .select('*')
        .order('ran_at', { ascending: false })
        .limit(15);
      
      if (runsErr) throw runsErr;
      setScraperRuns(runs || []);

      // 2. Fetch failed AI summaries
      const { data: failed, error: failedErr } = await supabase
        .from('tenders')
        .select('id, raw_id, title, authority, summary')
        .eq('ai_status', 'failed')
        .order('created_at', { ascending: false });
      
      if (failedErr) throw failedErr;
      setFailedTenders(failed as any[] || []);

      // 3. Fetch current month's AI usage records
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0,0,0,0);

      const { data: usage, error: usageErr } = await supabase
        .from('ai_usage')
        .select('*')
        .gte('created_at', startOfMonth.toISOString())
        .order('created_at', { ascending: false });

      if (usageErr) throw usageErr;
      setAiUsage(usage || []);

      // 4. Fetch subscriptions for Stage 3 Billing Metrics
      const { data: subs, error: subsErr } = await supabase
        .from('subscriptions')
        .select('*');

      let activePro = 0;
      let activeTeam = 0;
      let activeFree = 0;
      let mrr = 0;

      if (!subsErr && subs) {
        subs.forEach((sub: any) => {
          if (sub.status === 'active' || sub.status === 'grace') {
            if (sub.plan === 'pro') {
              activePro++;
              const start = new Date(sub.created_at);
              const end = new Date(sub.current_period_end);
              const diffDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
              mrr += diffDays > 60 ? 2082.5 : 2499;
            } else if (sub.plan === 'team') {
              activeTeam++;
              mrr += 5999;
            } else {
              activeFree++;
            }
          }
        });
      }

      // 5. Fetch 7-day WhatsApp digest logs
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const { count: digestCount } = await supabase
        .from('digest_log')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'sent')
        .gte('sent_at', sevenDaysAgo.toISOString());

      const digestsSent7d = digestCount || 0;

      // 6. Claude Cost Per Active User
      const totalClaudeCost = (usage || []).reduce((acc: number, curr: any) => acc + (curr.est_cost_inr || 0), 0);
      const activePremiumUsers = activePro + activeTeam;
      const claudeCostPerActive = activePremiumUsers > 0 ? (totalClaudeCost / activePremiumUsers) : 0;

      // 7. Scraper 7-day health
      const { data: runs7d } = await supabase
        .from('scraper_runs')
        .select('id, status')
        .gte('ran_at', sevenDaysAgo.toISOString());

      let scraperRuns7d = 0;
      let scraperFailures7d = 0;

      if (runs7d) {
        scraperRuns7d = runs7d.length;
        scraperFailures7d = runs7d.filter((r: any) => r.status === 'failed').length;
      }

      setMetrics({
        mrr,
        activePro,
        activeTeam,
        activeFree,
        digestsSent7d,
        claudeCostPerActive,
        scraperRuns7d,
        scraperFailures7d
      });

    } catch (err) {
      console.error('Error fetching admin data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Run scraper on-demand
  const handleRunScraper = async (source: string) => {
    setTriggeringScraper(prev => ({ ...prev, [source]: true }));
    try {
      const response = await fetch(`/api/cron/scrape/${source}`);
      const data = await response.json();
      if (!response.ok) {
        alert(`Scraper error: ${data.error || 'Unknown failure'}`);
      } else {
        alert(`Scraper completed successfully!\nTenders Found: ${data.tenders_found}\nNew Tenders Added: ${data.new_tenders}`);
      }
      fetchDashboardData();
    } catch (err: any) {
      alert(`Network error running scraper: ${err.message || String(err)}`);
    } finally {
      setTriggeringScraper(prev => ({ ...prev, [source]: false }));
    }
  };

  // Run summarization pipeline
  const handleRunSummarize = async () => {
    setTriggeringSummarize(true);
    try {
      const response = await fetch('/api/cron/summarize');
      const data = await response.json();
      if (!response.ok) {
        alert(`Summarization pipeline error: ${data.error || 'Unknown failure'}`);
      } else {
        alert(`Summarization batch finished!\nIngested: ${data.processed}\nSuccess: ${data.succeeded}\nFailed: ${data.failed}`);
      }
      fetchDashboardData();
    } catch (err: any) {
      alert(`Network error: ${err.message || String(err)}`);
    } finally {
      setTriggeringSummarize(false);
    }
  };

  // Reprocess single failed tender
  const handleReprocess = async (tenderId: string, rawId: string) => {
    setReprocessingTender(prev => ({ ...prev, [tenderId]: true }));
    try {
      const response = await fetch('/api/admin/reprocess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawId, tenderId }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        alert(`Reprocessing failed: ${data.error || 'Check logs'}`);
      } else {
        alert(`Tender reprocessed successfully! Status updated to OK.`);
      }
      fetchDashboardData();
    } catch (err: any) {
      alert(`Error re-running AI: ${err.message || String(err)}`);
    } finally {
      setReprocessingTender(prev => ({ ...prev, [tenderId]: false }));
    }
  };

  // Handle manual submission
  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualSubmitting(true);
    setManualMessage(null);
    setManualError(null);

    try {
      const response = await fetch('/api/admin/manual-entry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: manualTitle,
          authority: manualAuthority,
          deadline: manualDeadline || null,
          docUrl: manualDocUrl || null,
          rawText: manualRawText,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to submit manual tender.');
      }

      setManualMessage('Manual tender submitted successfully as raw data! Trigger the Summarizer pipeline to process it.');
      setManualTitle('');
      setManualAuthority('');
      setManualDeadline('');
      setManualDocUrl('');
      setManualRawText('');
      fetchDashboardData();
    } catch (err: any) {
      setManualError(err.message || 'Error occurred during submission.');
    } finally {
      setManualSubmitting(false);
    }
  };

  // Budget calculations
  const totalCostInr = aiUsage.reduce((acc, curr) => acc + curr.est_cost_inr, 0);
  const purposeCostMap = aiUsage.reduce((acc, curr) => {
    acc[curr.purpose] = (acc[curr.purpose] || 0) + curr.est_cost_inr;
    return acc;
  }, {} as Record<string, number>);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success': return 'text-success border-success bg-green-950/20';
      case 'blocked': return 'text-warning border-warning bg-amber-950/20';
      case 'failed': return 'text-danger border-danger bg-red-950/20';
      default: return 'text-muted border-border bg-card';
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground font-mono">
      {/* Top Header */}
      <header className="border-b border-border bg-card px-4 py-3">
        <div className="mx-auto max-w-7xl flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Link href="/tenders" className="flex items-center gap-1 text-xs text-muted hover:text-accent uppercase">
              <ArrowLeft size={14} /> Back to feed
            </Link>
            <span className="text-muted">|</span>
            <span className="text-sm font-bold text-accent tracking-wider uppercase">
              &gt;_ ENERTENDER SYSTEM TELEMETRY
            </span>
          </div>
          <button 
            onClick={fetchDashboardData}
            className="text-xs text-muted hover:text-accent flex items-center gap-1.5"
          >
            <RefreshCw size={12} className={loading && scraperRuns.length > 0 ? 'animate-spin' : ''} />
            REFRESH
          </button>
        </div>
      </header>

      {loading && scraperRuns.length === 0 ? (
        <div className="flex-grow flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="animate-spin text-accent" size={32} />
            <span>&gt;_ OPENING ADMIN PORTS...</span>
          </div>
        </div>
      ) : (
        <main className="mx-auto max-w-7xl w-full p-4 md:py-8 space-y-8">
          
          {/* Top Panel: Control Triggers & Financial Audits */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Scraper Telemetry Controller */}
            <section className="border border-border bg-card p-5 rounded space-y-4 lg:col-span-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-accent border-b border-border pb-2 flex items-center gap-1.5">
                <Database size={16} /> Scraper Ingestion Commands
              </h2>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {['seci', 'gem', 'ntpc', 'tsspdcl'].map((src) => (
                  <button
                    key={src}
                    disabled={triggeringScraper[src]}
                    onClick={() => handleRunScraper(src)}
                    className="border border-border bg-background p-3 rounded hover:border-accent/40 text-center hover:text-accent transition group flex flex-col items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <span className="text-xs font-bold uppercase tracking-wide">{src} SCRAPE</span>
                    {triggeringScraper[src] ? (
                      <Loader2 className="animate-spin text-accent" size={14} />
                    ) : (
                      <Play className="text-muted group-hover:text-accent" size={14} />
                    )}
                  </button>
                ))}
              </div>

              <div className="pt-2 flex flex-col md:flex-row gap-3">
                <button
                  disabled={triggeringSummarize}
                  onClick={handleRunSummarize}
                  className="flex-grow flex items-center justify-center gap-2 border border-accent/40 bg-accent/5 hover:bg-accent hover:text-background p-3 rounded font-bold text-xs uppercase tracking-wider transition disabled:opacity-50 text-accent"
                >
                  {triggeringSummarize ? (
                    <>
                      <Loader2 className="animate-spin" size={14} /> Summarization Pipeline Processing...
                    </>
                  ) : (
                    <>
                      <Settings size={14} /> Trigger Summarizer Pipeline (Batch of 40)
                    </>
                  )}
                </button>
                <button
                  disabled={seeding}
                  onClick={handleSeedTenders}
                  className="border border-border bg-background hover:bg-card-hover px-4 py-3 rounded font-bold text-xs uppercase tracking-wider transition disabled:opacity-50 text-foreground flex items-center justify-center gap-2"
                >
                  {seeding ? (
                    <>
                      <Loader2 className="animate-spin text-accent" size={14} /> Seeding...
                    </>
                  ) : (
                    '[ Seed 15 Tenders ]'
                  )}
                </button>
              </div>
            </section>

            {/* AI Budget Audit */}
            <section className="border border-border bg-card p-5 rounded space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-accent border-b border-border pb-2 flex items-center gap-1.5">
                <Coins size={16} /> AI Cost Audit (MTD)
              </h2>
              
              <div className="space-y-4">
                <div className="bg-background border border-border p-4 rounded text-center">
                  <span className="text-[10px] text-muted uppercase tracking-wider">Total Est. Cost</span>
                  <div className="text-2xl font-bold text-white mt-1">
                    ₹ {totalCostInr.toFixed(2)}
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <h3 className="text-muted uppercase font-bold border-b border-border/40 pb-1">Cost by Purpose</h3>
                  {Object.keys(purposeCostMap).length === 0 ? (
                    <p className="text-muted italic">No AI transactions recorded this month.</p>
                  ) : (
                    Object.entries(purposeCostMap).map(([pur, cost]) => (
                      <div key={pur} className="flex justify-between items-center font-mono">
                        <span className="text-foreground">{pur}:</span>
                        <span className="text-white font-bold">₹ {cost.toFixed(2)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* Stage 3 Billing & Retention Metrics Section */}
          <section className="border border-border bg-card p-5 rounded space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-accent border-b border-border pb-2 flex items-center gap-1.5">
              <TrendingUp size={16} /> Stage 3 Billing & Retention Metrics
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="bg-background border border-border p-4 rounded text-center">
                <span className="text-[10px] text-muted uppercase tracking-wider">MRR</span>
                <div className="text-xl font-bold text-white mt-1">₹ {metrics.mrr.toLocaleString('en-IN')}</div>
              </div>
              <div className="bg-background border border-border p-4 rounded text-center">
                <span className="text-[10px] text-muted uppercase tracking-wider">Subscribers</span>
                <div className="text-sm font-bold text-white mt-1">
                  Pro: {metrics.activePro} | Team: {metrics.activeTeam}
                </div>
                <div className="text-[10px] text-muted mt-1">Free Sandbox: {metrics.activeFree}</div>
              </div>
              <div className="bg-background border border-border p-4 rounded text-center">
                <span className="text-[10px] text-muted uppercase tracking-wider">Digests (7d)</span>
                <div className="text-xl font-bold text-white mt-1">{metrics.digestsSent7d} Sent</div>
              </div>
              <div className="bg-background border border-border p-4 rounded text-center">
                <span className="text-[10px] text-muted uppercase tracking-wider">Claude / User</span>
                <div className="text-xl font-bold text-white mt-1">₹ {metrics.claudeCostPerActive.toFixed(2)}</div>
              </div>
              <div className="bg-background border border-border p-4 rounded text-center">
                <span className="text-[10px] text-muted uppercase tracking-wider">Scraper Health (7d)</span>
                <div className="text-sm font-bold text-white mt-1">
                  {metrics.scraperRuns7d} Runs
                </div>
                <div className="text-[10px] text-red-400 mt-1">
                  {metrics.scraperFailures7d} Failures ({metrics.scraperRuns7d > 0 ? ((metrics.scraperFailures7d / metrics.scraperRuns7d) * 100).toFixed(0) : 0}% rate)
                </div>
              </div>
            </div>
          </section>

          {/* Middle Panel: Scraper Runs Logs */}
          <section className="border border-border bg-card p-5 rounded space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-accent border-b border-border pb-2 flex items-center gap-1.5">
              <TrendingUp size={16} /> Scraper Ingestion History logs
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted font-bold">
                    <th className="py-2">Source</th>
                    <th className="py-2">Ran At</th>
                    <th className="py-2">Tenders Found</th>
                    <th className="py-2">New Tenders</th>
                    <th className="py-2">Status</th>
                    <th className="py-2 max-w-xs">Error Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {scraperRuns.map((run) => (
                    <tr key={run.id} className="hover:bg-card-hover/40 transition">
                      <td className="py-2.5 font-bold uppercase">{run.source}</td>
                      <td className="py-2.5">{new Date(run.ran_at).toLocaleString()}</td>
                      <td className="py-2.5">{run.tenders_found}</td>
                      <td className="py-2.5 font-bold text-accent">{run.new_tenders}</td>
                      <td className="py-2.5">
                        <span className={`inline-block border px-2 py-0.5 rounded text-[10px] font-bold uppercase ${getStatusColor(run.status)}`}>
                          {run.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-muted max-w-xs truncate" title={run.error_text || ''}>
                        {run.error_text || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Lower Panel: Failed Tenders & Manual Entry Forms */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Failed AI Telemetry List */}
            <section className="border border-border bg-card p-5 rounded space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-accent border-b border-border pb-2 flex items-center gap-1.5">
                <AlertTriangle size={16} /> Failed AI Summaries Recovery ({failedTenders.length})
              </h2>

              {failedTenders.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted uppercase">
                  No failed AI summarization packets in memory buffers.
                </div>
              ) : (
                <div className="space-y-3 overflow-y-auto max-h-96 pr-2">
                  {failedTenders.map((tender) => (
                    <div key={tender.id} className="border border-border p-3 rounded bg-background flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                      <div className="space-y-1 flex-grow">
                        <span className="text-[10px] text-accent font-bold uppercase">{tender.authority}</span>
                        <h4 className="text-xs font-bold text-white uppercase line-clamp-1">{tender.title}</h4>
                        <p className="text-[10px] text-red-400 font-mono truncate">{tender.summary}</p>
                      </div>
                      <button
                        disabled={reprocessingTender[tender.id]}
                        onClick={() => handleReprocess(tender.id, tender.raw_id)}
                        className="flex-shrink-0 text-[10px] font-bold border border-red-500/40 hover:bg-red-500 hover:text-white px-2.5 py-1.5 rounded transition uppercase disabled:opacity-50 text-red-400"
                      >
                        {reprocessingTender[tender.id] ? (
                          <Loader2 className="animate-spin" size={10} />
                        ) : (
                          'Re-Run AI'
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Manual Ingestion Terminal */}
            <section className="border border-border bg-card p-5 rounded space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-accent border-b border-border pb-2 flex items-center gap-1.5">
                <PlusCircle size={16} /> Manual Ingestion Form
              </h2>

              <form onSubmit={handleManualSubmit} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-muted uppercase mb-1">Tender Title*</label>
                    <input
                      type="text"
                      required
                      value={manualTitle}
                      onChange={(e) => setManualTitle(e.target.value)}
                      placeholder="e.g. 5MW Grid Connected Solar Power Plant"
                      className="w-full bg-[#0c0f16] border border-border p-2 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-muted uppercase mb-1">Issuing Authority</label>
                    <input
                      type="text"
                      value={manualAuthority}
                      onChange={(e) => setManualAuthority(e.target.value)}
                      placeholder="e.g. Telangana State Renewable Energy"
                      className="w-full bg-[#0c0f16] border border-border p-2 rounded"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-muted uppercase mb-1">Closing Deadline</label>
                    <input
                      type="date"
                      value={manualDeadline}
                      onChange={(e) => setManualDeadline(e.target.value)}
                      className="w-full bg-[#0c0f16] border border-border p-2 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-muted uppercase mb-1">Official Document URL</label>
                    <input
                      type="url"
                      value={manualDocUrl}
                      onChange={(e) => setManualDocUrl(e.target.value)}
                      placeholder="https://example.com/tender-docs.pdf"
                      className="w-full bg-[#0c0f16] border border-border p-2 rounded"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-muted uppercase mb-1">Raw Specifications Text*</label>
                  <textarea
                    required
                    rows={4}
                    value={manualRawText}
                    onChange={(e) => setManualRawText(e.target.value)}
                    placeholder="Paste the full text, turnover requirements, technical specifications, and key guidelines here for the AI summarizer to extract..."
                    className="w-full bg-[#0c0f16] border border-border p-2 rounded focus:outline-none focus:border-accent"
                  />
                </div>

                {manualError && (
                  <div className="rounded border border-red-500/20 bg-red-950/20 p-2.5 text-red-400">
                    {manualError}
                  </div>
                )}

                {manualMessage && (
                  <div className="rounded border border-green-500/20 bg-green-950/20 p-2.5 text-green-400">
                    {manualMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={manualSubmitting}
                  className="w-full bg-accent text-background p-2.5 rounded font-bold uppercase tracking-wider hover:bg-accent-hover transition disabled:opacity-50"
                >
                  {manualSubmitting ? 'INGESTING...' : '[ INGEST MANUAL TENDER ]'}
                </button>
              </form>
            </section>
          </div>
        </main>
      )}

      {/* RLS / AI Honesty Footer */}
      <footer className="border-t border-border bg-card/30 py-4 text-center text-[10px] text-muted">
        <p>© ENERTENDER ANALYTICS TELEMETRY TERMINAL</p>
      </footer>
    </div>
  );
}
