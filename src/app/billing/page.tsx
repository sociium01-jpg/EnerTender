'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { PLAN_CONFIGS } from '@/lib/billing';
import { 
  ArrowLeft, 
  Loader2, 
  CreditCard, 
  Check, 
  ShieldAlert, 
  Award, 
  XOctagon, 
  UserCheck, 
  Zap, 
  Calendar 
} from 'lucide-react';

export default function BillingPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [session, setSession] = useState<any>(null);
  
  // Billing States
  const [sub, setSub] = useState<any>(null);
  const [usage, setUsage] = useState<any>({ fit_scores_used: 0, checklists_used: 0 });
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');

  // User Settings (WhatsApp Notifications)
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [whatsappOptIn, setWhatsappOptIn] = useState(false);
  const [priorityAlertsOptIn, setPriorityAlertsOptIn] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Load script helper
  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  // Auth check
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push('/login');
      } else {
        setSession(session);
      }
    });
  }, [router]);

  const loadBillingData = useCallback(async () => {
    if (!session) return;
    setLoading(true);

    try {
      // 1. Fetch user subscription
      const { data: subData, error: subErr } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (subErr) throw subErr;
      setSub(subData || { plan: 'free', status: 'active', seats: 1, current_period_end: null });

      // 2. Fetch current month's usage
      const now = new Date();
      const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      const { data: usageData } = await supabase
        .from('usage_counters')
        .select('*')
        .eq('user_id', session.user.id)
        .eq('month', currentMonth)
        .maybeSingle();

      if (usageData) {
        setUsage(usageData);
      }

      // 3. Fetch user settings
      const { data: settingsData } = await supabase
        .from('user_settings')
        .select('*')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (settingsData) {
        setWhatsappNumber(settingsData.whatsapp_number || '');
        setWhatsappOptIn(!!settingsData.whatsapp_opt_in);
        setPriorityAlertsOptIn(!!settingsData.priority_alerts_opt_in);
      }
    } catch (err) {
      console.error('Error loading billing dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (session) {
      loadBillingData();
    }
  }, [session, loadBillingData]);

  // Handle Subscription Upgrades
  const handleUpgrade = async (plan: 'pro' | 'team') => {
    if (!session) return;
    setProcessing(true);

    try {
      const res = await fetch('/api/billing/create-subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ plan, period: plan === 'pro' ? billingPeriod : 'monthly' })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to initialize subscription checkout');
      }

      // Check if server is running in mock billing mode
      if (data.mock) {
        alert(`[DEV MODE] Mock upgrade activated successfully! You are now subscribed to ${plan.toUpperCase()}.`);
        await loadBillingData();
        setProcessing(false);
        return;
      }

      // Live Razorpay Checkout flow
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        alert('Failed to load Razorpay payment gateway script. Try disabling adblockers.');
        setProcessing(false);
        return;
      }

      const options = {
        key: data.keyId,
        subscription_id: data.subscriptionId,
        name: 'EnerTender',
        description: `Upgrade to ${plan.toUpperCase()}`,
        handler: async function (response: any) {
          alert('Payment captured! Your subscription state will update in a few seconds.');
          // Force a slight delay to allow webhook database triggers to write
          setTimeout(async () => {
            await loadBillingData();
            setProcessing(false);
          }, 2000);
        },
        modal: {
          ondismiss: function () {
            setProcessing(false);
          }
        },
        prefill: {
          email: session.user.email
        },
        theme: {
          color: '#e2b714'
        }
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.open();

    } catch (err: any) {
      alert(err.message || String(err));
      setProcessing(false);
    }
  };

  // Handle Subscription Cancellations
  // Save Notification Preference Settings
  const handleSaveSettings = async () => {
    if (!session) return;
    setSavingSettings(true);
    try {
      const { error } = await supabase
        .from('user_settings')
        .upsert({
          user_id: session.user.id,
          whatsapp_number: whatsappNumber,
          whatsapp_opt_in: whatsappOptIn,
          priority_alerts_opt_in: priorityAlertsOptIn
        }, { onConflict: 'user_id' });

      if (error) throw error;
      alert('Notification preferences updated successfully!');
    } catch (err: any) {
      alert(err.message || 'Failed to update preferences');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCancel = async () => {
    if (!session || !sub) return;
    if (!confirm('Are you sure you want to cancel your subscription? You will still retain access until the end of your billing cycle.')) return;
    
    setProcessing(true);

    try {
      const res = await fetch('/api/billing/cancel-subscription', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to request subscription cancellation');
      }

      alert(data.message || 'Subscription successfully scheduled for cancellation.');
      await loadBillingData();
    } catch (err: any) {
      alert(err.message || String(err));
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-background items-center justify-center text-foreground font-mono">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="animate-spin text-accent" size={32} />
          <span>&gt;_ OPENING BILLING GATEWAYS...</span>
        </div>
      </div>
    );
  }

  const activePlan = sub.plan || 'free';
  const planLimits = PLAN_CONFIGS[activePlan] || PLAN_CONFIGS.free;

  // Usage stats calculations
  const fitScoreLimit = planLimits.fitScoresLimit;
  const checklistLimit = planLimits.checklistsLimit;

  const fitScorePct = Math.min(100, Math.round((usage.fit_scores_used / fitScoreLimit) * 100));
  const checklistPct = Math.min(100, Math.round((usage.checklists_used / checklistLimit) * 100));

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground font-mono">
      {/* Top Navbar */}
      <header className="border-b border-border bg-card px-4 py-3 sticky top-0 z-10">
        <div className="mx-auto max-w-7xl flex items-center justify-between">
          <Link href="/tenders" className="flex items-center gap-1.5 text-xs text-muted hover:text-accent font-semibold uppercase">
            <ArrowLeft size={14} /> Back to dashboard
          </Link>
          <span className="text-xl font-bold text-accent tracking-wider">
            &gt;_ SUBSCRIPTION_MANAGEMENT
          </span>
          <span className="text-xs text-muted hidden sm:inline uppercase">
            SECURE RAZORPAY BILLING
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-4xl w-full p-4 md:py-8 space-y-8">

        {/* Current Subscription Status Panel */}
        <section className="border border-border bg-card p-6 rounded space-y-6">
          <h2 className="text-sm font-bold uppercase text-accent border-b border-border pb-2 flex items-center gap-1.5">
            <CreditCard size={16} /> Active Subscription Status
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-1">
              <span className="text-[10px] text-muted uppercase">Plan tier</span>
              <p className="text-2xl font-bold uppercase text-white flex items-center gap-1.5">
                {activePlan === 'free' ? 'Free Sandbox' : activePlan === 'pro' ? 'Pro Copilot' : 'Team Hub'}
                {activePlan !== 'free' && <Award size={18} className="text-accent animate-pulse" />}
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] text-muted uppercase">Subscription status</span>
              <p className="text-lg font-bold text-white flex items-center gap-2">
                {sub.status === 'active' && (
                  <span className="text-success border border-success/30 bg-green-950/20 px-2 py-0.5 rounded text-xs uppercase">
                    ● ACTIVE / CURRENT
                  </span>
                )}
                {sub.status === 'grace' && (
                  <span className="text-warning border border-warning/30 bg-amber-950/20 px-2 py-0.5 rounded text-xs uppercase">
                    ▲ GRACE PERIOD (5 DAYS FAILSAFE)
                  </span>
                )}
                {sub.status === 'cancelled' && (
                  <span className="text-danger border border-danger/30 bg-red-950/20 px-2 py-0.5 rounded text-xs uppercase">
                    ■ SCHEDULED CANCELLATION
                  </span>
                )}
                {sub.status === 'halted' && (
                  <span className="text-danger border border-danger/30 bg-red-950/20 px-2 py-0.5 rounded text-xs uppercase">
                    X SUSPENDED / INACTIVE
                  </span>
                )}
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] text-muted uppercase">Renewal/End Date</span>
              <p className="text-sm text-foreground flex items-center gap-1">
                <Calendar size={14} className="text-muted" />
                {sub.current_period_end 
                  ? new Date(sub.current_period_end).toLocaleDateString('en-IN') 
                  : 'N/A (Free Sandbox)'}
              </p>
            </div>
          </div>

          {/* Grace Status Alert Banner */}
          {sub.status === 'grace' && (
            <div className="border border-warning bg-warning/5 p-4 rounded text-xs text-warning flex items-start gap-3">
              <ShieldAlert size={16} className="mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-bold">PAYMENT FAILED: Subscription Halted</p>
                <p className="mt-1 leading-relaxed">
                  Your payment could not be processed. We are keeping your premium telemetry tools online during a 5-day grace period. Upgrade or re-authorize billing to avoid demotion.
                </p>
              </div>
            </div>
          )}

          {/* Subscription cancellation button */}
          {activePlan !== 'free' && sub.status !== 'cancelled' && (
            <div className="pt-4 border-t border-border flex justify-end">
              <button
                disabled={processing}
                onClick={handleCancel}
                className="border border-red-500/30 text-red-400 bg-red-950/5 hover:bg-red-500 hover:text-background px-4 py-2 rounded text-xs font-bold uppercase transition disabled:opacity-50 flex items-center gap-1.5"
              >
                {processing ? <Loader2 size={12} className="animate-spin" /> : <XOctagon size={12} />}
                [ Cancel Subscription ]
              </button>
            </div>
          )}
        </section>

        {/* Stage 3 WhatsApp Alerts Configurations */}
        {activePlan !== 'free' && (
          <section className="border border-border bg-card p-6 rounded space-y-4">
            <h2 className="text-sm font-bold uppercase text-accent border-b border-border pb-2 flex items-center gap-1.5 font-mono">
              <Zap size={16} /> Notification Settings (WhatsApp Alerts)
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              <div className="space-y-4">
                <div>
                  <label className="block text-muted uppercase mb-1">WhatsApp Phone Number</label>
                  <input
                    type="tel"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    className="w-full bg-[#0c0f16] border border-border p-2 rounded text-white font-mono"
                    placeholder="e.g. +919876543210"
                  />
                  <p className="text-[10px] text-muted mt-1 font-mono">Include country code (e.g. +91 for India)</p>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <label className="flex items-center gap-2 cursor-pointer hover:text-accent">
                  <input
                    type="checkbox"
                    checked={whatsappOptIn}
                    onChange={(e) => setWhatsappOptIn(e.target.checked)}
                    className="rounded text-accent focus:ring-accent border-border"
                  />
                  <div>
                    <span className="font-bold">Opt-in to WhatsApp Daily Digest</span>
                    <p className="text-[10px] text-muted">Receive target tender matches directly on WhatsApp every morning at 07:30 IST.</p>
                  </div>
                </label>

                <label className="flex items-center gap-2 cursor-pointer hover:text-accent">
                  <input
                    type="checkbox"
                    checked={priorityAlertsOptIn}
                    onChange={(e) => setPriorityAlertsOptIn(e.target.checked)}
                    className="rounded text-accent focus:ring-accent border-border"
                  />
                  <div>
                    <span className="font-bold">Opt-in to Priority Bidding Alerts</span>
                    <p className="text-[10px] text-muted">Receive instant WhatsApp alerts for urgent high-fit tenders (score &ge; 80, deadline &lt; 10 days).</p>
                  </div>
                </label>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-border/40">
              <button
                disabled={savingSettings}
                onClick={handleSaveSettings}
                className="bg-accent text-background hover:bg-accent-hover px-4 py-1.5 rounded text-xs font-bold uppercase transition disabled:opacity-50 flex items-center gap-1.5"
              >
                {savingSettings ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                [ Save Notification Settings ]
              </button>
            </div>
          </section>
        )}

        {/* Current Month Quota Usage Displays */}
        <section className="border border-border bg-card p-6 rounded space-y-6">
          <h2 className="text-sm font-bold uppercase text-accent border-b border-border pb-2">
            Monthly Quota Thresholds
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-xs">
            {/* Fit-Scores Gauge */}
            <div className="space-y-3">
              <div className="flex justify-between font-bold text-white uppercase">
                <span>AI Fit-Scoring Runs</span>
                <span>
                  {activePlan === 'free' ? `${usage.fit_scores_used} / ${fitScoreLimit}` : `${usage.fit_scores_used} / Unlimited`}
                </span>
              </div>
              <div className="w-full h-3 bg-background border border-border rounded overflow-hidden">
                <div 
                  className={`h-full transition-all duration-300 ${activePlan !== 'free' ? 'bg-success' : fitScorePct > 80 ? 'bg-red-500' : 'bg-accent'}`}
                  style={{ width: activePlan === 'free' ? `${fitScorePct}%` : '100%' }}
                />
              </div>
              <p className="text-[10px] text-muted leading-relaxed">
                Fit-scoring triggers deep-compliance evaluations against profile specifications. Pro/Team accounts receive unlimited scans.
              </p>
            </div>

            {/* Checklists Gauge */}
            <div className="space-y-3">
              <div className="flex justify-between font-bold text-white uppercase">
                <span>Pre-Qual Checklists Compiled</span>
                <span>{usage.checklists_used} / {checklistLimit}</span>
              </div>
              <div className="w-full h-3 bg-background border border-border rounded overflow-hidden">
                <div 
                  className={`h-full transition-all duration-300 ${checklistPct > 80 ? 'bg-red-500' : 'bg-accent'}`}
                  style={{ width: `${checklistPct}%` }}
                />
              </div>
              <p className="text-[10px] text-muted leading-relaxed">
                Full-text parsing compiles interactive compliance checklists. Plan limits: Free (2), Pro (25), Team (100).
              </p>
            </div>
          </div>
        </section>

        {/* Upgrade / Pricing Plans Selection Grid */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-3">
            <h2 className="text-sm font-bold uppercase text-accent">
              Pricing & Tiers configuration
            </h2>
            
            {/* Monthly/Yearly toggle */}
            <div className="inline-flex bg-card border border-border p-1 rounded text-[10px] font-bold no-print">
              <button 
                onClick={() => setBillingPeriod('monthly')}
                className={`px-3 py-1.5 rounded transition uppercase ${billingPeriod === 'monthly' ? 'bg-accent text-background' : 'text-muted hover:text-white'}`}
              >
                Monthly billing
              </button>
              <button 
                onClick={() => setBillingPeriod('yearly')}
                className={`px-3 py-1.5 rounded transition uppercase ${billingPeriod === 'yearly' ? 'bg-accent text-background' : 'text-muted hover:text-white'}`}
              >
                Yearly billing (Save 17%)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            
            {/* Free Sandbox */}
            <div className={`border rounded p-6 bg-card space-y-6 flex flex-col justify-between relative ${activePlan === 'free' ? 'border-accent shadow-md shadow-accent/5' : 'border-border'}`}>
              <div className="space-y-4">
                <span className="text-[10px] font-bold uppercase text-muted tracking-widest block">SANDBOX</span>
                <h3 className="text-xl font-bold uppercase text-white">Free Plan</h3>
                <div className="text-2xl font-bold text-white">
                  ₹ 0 <span className="text-xs text-muted font-normal">/ month</span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  Basic trial matching feed to explore Indian public energy tenders.
                </p>
                <ul className="space-y-2 text-[10px] text-foreground pt-2">
                  <li className="flex items-center gap-1.5">
                    <Check size={12} className="text-success" /> 10 AI Fit-Scores / month
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check size={12} className="text-success" /> 2 compliance checklists / month
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check size={12} className="text-success" /> Standard dashboard feed
                  </li>
                </ul>
              </div>

              {activePlan === 'free' ? (
                <div className="border border-border text-center py-2 text-xs font-bold text-muted bg-card-hover rounded uppercase select-none flex items-center justify-center gap-1">
                  <UserCheck size={12} /> Active Plan
                </div>
              ) : (
                <div className="text-center py-2 text-xs font-bold text-muted border border-dashed border-border rounded uppercase select-none">
                  Basic Sandbox
                </div>
              )}
            </div>

            {/* Pro Copilot */}
            <div className={`border rounded p-6 bg-card space-y-6 flex flex-col justify-between relative ${activePlan === 'pro' ? 'border-accent shadow-md shadow-accent/5' : 'border-border hover:border-accent/40 transition'}`}>
              <div className="space-y-4">
                <span className="text-[10px] font-bold uppercase text-accent tracking-widest block flex items-center gap-1">
                  <Zap size={10} className="animate-bounce" /> MOST POPULAR
                </span>
                <h3 className="text-xl font-bold uppercase text-white">Pro Copilot</h3>
                <div className="text-2xl font-bold text-white">
                  {billingPeriod === 'monthly' ? '₹ 2,499' : '₹ 2,082'} 
                  <span className="text-xs text-muted font-normal">/ month</span>
                </div>
                <p className="text-[10px] text-accent">
                  {billingPeriod === 'yearly' ? 'Billed annually: ₹24,990 + GST' : 'Plus applicable GST'}
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  Full AI eligibility pipeline for active bidding energy engineers.
                </p>
                <ul className="space-y-2 text-[10px] text-foreground pt-2">
                  <li className="flex items-center gap-1.5">
                    <Check size={12} className="text-success" /> <strong>Unlimited</strong> AI Fit-Scores
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check size={12} className="text-success" /> 25 compliance checklists / month
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check size={12} className="text-success" /> WhatsApp Daily Digests opt-in
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check size={12} className="text-success" /> Immediate Priority Alerts opt-in
                  </li>
                </ul>
              </div>

              {activePlan === 'pro' ? (
                <div className="border border-success text-center py-2 text-xs font-bold text-success bg-green-950/20 rounded uppercase select-none flex items-center justify-center gap-1">
                  <UserCheck size={12} /> Active Plan
                </div>
              ) : (
                <button
                  disabled={processing}
                  onClick={() => handleUpgrade('pro')}
                  className="w-full bg-accent text-background hover:bg-accent-hover py-2.5 rounded text-xs font-bold uppercase transition disabled:opacity-50 flex items-center justify-center gap-1"
                >
                  {processing ? <Loader2 size={12} className="animate-spin" /> : <Zap size={12} />}
                  Upgrade to Pro
                </button>
              )}
            </div>

            {/* Team Hub */}
            <div className={`border rounded p-6 bg-card space-y-6 flex flex-col justify-between relative ${activePlan === 'team' ? 'border-accent shadow-md shadow-accent/5' : 'border-border hover:border-accent/40 transition'}`}>
              <div className="space-y-4">
                <span className="text-[10px] font-bold uppercase text-muted tracking-widest block">CORPORATE</span>
                <h3 className="text-xl font-bold uppercase text-white">Team Hub</h3>
                <div className="text-2xl font-bold text-white">
                  ₹ 5,999 <span className="text-xs text-muted font-normal">/ month</span>
                </div>
                <p className="text-[10px] text-muted">Plus applicable GST. Monthly billing.</p>
                <p className="text-xs text-muted leading-relaxed">
                  Collaborative tender assessment for engineering corporate desks.
                </p>
                <ul className="space-y-2 text-[10px] text-foreground pt-2">
                  <li className="flex items-center gap-1.5">
                    <Check size={12} className="text-success" /> <strong>Pro advantages</strong> included
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check size={12} className="text-success" /> Up to <strong>3 User Seats</strong> (Shared access)
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check size={12} className="text-success" /> 100 compliance checklists / month
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check size={12} className="text-success" /> Priority dedicated support channels
                  </li>
                </ul>
              </div>

              {activePlan === 'team' ? (
                <div className="border border-success text-center py-2 text-xs font-bold text-success bg-green-950/20 rounded uppercase select-none flex items-center justify-center gap-1">
                  <UserCheck size={12} /> Active Plan
                </div>
              ) : (
                <button
                  disabled={processing}
                  onClick={() => handleUpgrade('team')}
                  className="w-full bg-accent text-background hover:bg-accent-hover py-2.5 rounded text-xs font-bold uppercase transition disabled:opacity-50 flex items-center justify-center gap-1"
                >
                  {processing ? <Loader2 size={12} className="animate-spin" /> : <Award size={12} />}
                  Upgrade to Team
                </button>
              )}
            </div>

          </div>
        </section>

      </main>

      {/* RLS / AI Honesty Disclaimer Footer */}
      <footer className="border-t border-border bg-card/30 py-4 mt-auto text-center text-[10px] text-muted">
        <p className="px-4">
          All transactions are processed securely. Subscriptions verify compliance and usage under fair play regulations.
        </p>
      </footer>
    </div>
  );
}
