'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import UpgradeModal from '@/app/components/UpgradeModal';
import { 
  Bookmark, 
  BookmarkCheck, 
  Filter, 
  LogOut, 
  RefreshCw, 
  Search, 
  User, 
  Cpu, 
  Sparkles, 
  ChevronDown, 
  ChevronUp, 
  Award,
  Loader2,
  ShieldAlert
} from 'lucide-react';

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

interface Match {
  id: string;
  score: number;
  verdict: "Strong fit" | "Likely eligible" | "Borderline" | "Not eligible";
  reasons_for: string[];
  reasons_against: string[];
  profile_version: number;
  tenders: Tender;
}

export default function TendersFeed() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<any>(null);
  
  // Dashboard Tabs
  const [activeTab, setActiveTab] = useState<'matches' | 'all'>('matches');
  const [profile, setProfile] = useState<any>(null);
  
  // Scored Matches State
  const [matches, setMatches] = useState<Match[]>([]);
  const [showIneligible, setShowIneligible] = useState(false);
  const [unscoredCount, setUnscoredCount] = useState(0);
  const [scoping, setScoping] = useState(false);
  
  // All Tenders State
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [totalCount, setTotalCount] = useState(0);

  // Filters State (For All Tenders)
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [valueBucket, setValueBucket] = useState('');
  const [authority, setAuthority] = useState('');
  const [urgency, setUrgency] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const limit = 10;

  // Upgrade Modal State
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);
  const [upgradeDescription, setUpgradeDescription] = useState('');
  const [deadlineAlerts, setDeadlineAlerts] = useState<Tender[]>([]);

  // 1. Session verification
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push('/login');
      } else {
        setSession(session);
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

  // Check unscored tenders count
  const checkForUnscoredTenders = useCallback(async (profileData: any) => {
    if (!session || !profileData) return;
    try {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const { data: tendersData, error: tendersErr } = await supabase
        .from('tenders')
        .select('id, work_category, authority')
        .eq('ai_status', 'ok')
        .gte('publish_date', thirtyDaysAgo.toISOString());

      if (tendersErr) throw tendersErr;

      const { data: existingScores, error: scoresErr } = await supabase
        .from('fit_scores')
        .select('tender_id')
        .eq('user_id', session.user.id)
        .eq('profile_version', profileData.profile_version);

      if (scoresErr) throw scoresErr;

      const scoredTenderIds = new Set(existingScores?.map(s => s.tender_id) || []);
      const userCategories = Array.isArray(profileData.work_categories) ? profileData.work_categories : [];
      const userStates = Array.isArray(profileData.states_serviceable) ? profileData.states_serviceable : [];

      const eligibleUnscored = tendersData?.filter(t => {
        if (scoredTenderIds.has(t.id)) return false;
        if (!userCategories.includes(t.work_category)) return false;

        const authLower = t.authority?.toLowerCase() || '';
        const isTelanganaTender = authLower.includes('telangana') || authLower.includes('tsspdcl');
        const servesTelangana = userStates.includes('Telangana');
        const servesNational = userStates.includes('National');

        if (isTelanganaTender) {
          return servesTelangana || servesNational;
        } else {
          return servesNational;
        }
      }) || [];

      setUnscoredCount(eligibleUnscored.length);
    } catch (err) {
      console.error('Error checking unscored tenders:', err);
    }
  }, [session]);

  // Load profile and matches data
  const loadProfileAndMatches = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      const { data: prof, error: profErr } = await supabase
        .from('company_profiles')
        .select('*')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (profErr) throw profErr;
      setProfile(prof);

      if (prof) {
        // Fetch matches
        const { data: scoredMatches, error: matchesErr } = await supabase
          .from('fit_scores')
          .select('*, tenders(*)')
          .eq('user_id', session.user.id)
          .eq('profile_version', prof.profile_version);

        if (matchesErr) throw matchesErr;
        
        // Filter out matches where tenders relation failed to fetch (orphan records)
        const validMatches = (scoredMatches || []).filter(m => m.tenders !== null);
        setMatches(validMatches as Match[]);
        
        // Check for unscored items
        await checkForUnscoredTenders(prof);
        setActiveTab('matches');
      } else {
        // Default to All Tenders if profile doesn't exist
        setActiveTab('all');
      }
    } catch (err) {
      console.error('Error loading matches dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, [session, checkForUnscoredTenders]);

  // Load All Tenders data (Stage 1 Feed)
  const fetchAllTenders = useCallback(async () => {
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
      console.error('Error fetching all tenders:', err);
    } finally {
      setLoading(false);
    }
  }, [session, search, category, valueBucket, authority, urgency, sortBy, page]);

  const fetchDeadlineAlerts = useCallback(async () => {
    if (!session) return;
    try {
      const { data: bms, error } = await supabase
        .from('bookmarks')
        .select('*, tenders(*)')
        .eq('user_id', session.user.id);

      if (error) throw error;

      const now = new Date();
      const threeDaysFromNow = new Date();
      threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);

      const alerts = (bms || [])
        .filter((b: any) => b.tenders !== null)
        .map((b: any) => b.tenders)
        .filter((t: any) => {
          const dl = new Date(t.deadline);
          return dl > now && dl <= threeDaysFromNow;
        });

      setDeadlineAlerts(alerts);
    } catch (err) {
      console.error('Error fetching deadline alerts:', err);
    }
  }, [session]);

  useEffect(() => {
    if (session) {
      loadProfileAndMatches();
      fetchDeadlineAlerts();
    }
  }, [session, loadProfileAndMatches, fetchDeadlineAlerts]);

  useEffect(() => {
    if (session && activeTab === 'all') {
      fetchAllTenders();
    }
  }, [activeTab, fetchAllTenders, session]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  // Run scoring telemetry trigger
  const handleTriggerScoring = async () => {
    if (!session) return;
    setScoping(true);
    try {
      const response = await fetch('/api/score-matches', {
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });
      const data = await response.json();
      
      if (!response.ok) {
        if (data.error === 'limit_reached') {
          setUpgradeDescription(data.message);
          setIsUpgradeOpen(true);
        } else {
          alert(`Telemetry process failed: ${data.message || data.error}`);
        }
      } else {
        alert(`Scan finished!\nSuccessfully scored: ${data.scored} tenders.\nRemaining unscored: ${data.remaining}`);
        await loadProfileAndMatches();
      }
    } catch (err: any) {
      alert(`Network error during scan: ${err.message || String(err)}`);
    } finally {
      setScoping(false);
    }
  };

  const toggleBookmark = async (e: React.MouseEvent, tenderId: string, isBookmarked: boolean, bookmarkId?: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!session) return;

    try {
      if (isBookmarked && bookmarkId) {
        const { error } = await supabase.from('bookmarks').delete().eq('id', bookmarkId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('bookmarks').insert({
          user_id: session.user.id,
          tender_id: tenderId,
        });
        if (error) throw error;
      }
      if (activeTab === 'all') fetchAllTenders();
      else loadProfileAndMatches();
    } catch (err) {
      console.error('Bookmark error:', err);
    }
  };

  // Badge colors
  const getScoreBadgeColor = (score: number) => {
    if (score >= 80) return 'border-success text-success bg-green-950/20';
    if (score >= 60) return 'border-amber-500 text-amber-400 bg-amber-950/20';
    return 'border-muted text-muted bg-card-hover';
  };

  const getUrgencyColor = (urg: string) => {
    switch (urg) {
      case 'red': return 'border-red-500 text-red-400 bg-red-950/20';
      case 'amber': return 'border-amber-500 text-amber-400 bg-amber-950/20';
      case 'green': return 'border-green-500 text-green-400 bg-green-950/20';
      default: return 'border-border text-muted bg-card';
    }
  };

  // Split matches between eligible (verdict !== 'Not eligible') and ineligible
  const eligibleMatches = matches
    .filter(m => m.verdict !== 'Not eligible')
    .sort((a, b) => b.score - a.score);
  
  const ineligibleMatches = matches
    .filter(m => m.verdict === 'Not eligible')
    .sort((a, b) => b.score - a.score);

  const totalPages = Math.ceil(totalCount / limit);

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground font-mono">
      {/* Top Navbar */}
      <header className="border-b border-border bg-card px-4 py-3 sticky top-0 z-10">
        <div className="mx-auto max-w-7xl flex items-center justify-between">
          <Link href="/" className="text-xl font-bold text-accent tracking-wider">
            &gt;_ ENERTENDER
          </Link>
          <div className="flex items-center space-x-3">
            {profile ? (
              <Link 
                href="/profile" 
                className="hidden sm:inline text-xs text-success border border-success/30 px-2.5 py-1 rounded bg-green-950/10 hover:border-success transition"
              >
                PROFILE STATUS: {profile.completeness_pct}% (V{profile.profile_version})
              </Link>
            ) : (
              <Link 
                href="/profile" 
                className="hidden sm:inline text-xs text-amber-400 border border-amber-400/30 px-2.5 py-1 rounded bg-amber-950/10 hover:border-amber-400 transition"
              >
                [ COMPLETE PROFILE WIZARD ]
              </Link>
            )}
            <Link 
              href="/billing" 
              className="text-xs border border-border px-2 py-1 rounded text-muted hover:text-accent mr-1"
            >
              [ BILLING ]
            </Link>
            <Link 
              href="/admin" 
              className="text-xs border border-border px-2 py-1 rounded text-muted hover:text-accent"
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
        
        {/* Left column: Profile info summary / Filters */}
        <aside className="lg:col-span-1 space-y-6">
          
          {/* Profile overview card */}
          <div className="border border-border bg-card p-4 rounded space-y-4">
            <span className="font-bold text-sm uppercase tracking-wider text-accent border-b border-border pb-2 flex items-center gap-1.5">
              <User size={14} /> Bidder Profile
            </span>
            {profile ? (
              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-muted block">Company:</span>
                  <p className="text-white font-bold uppercase">{profile.company_name}</p>
                </div>
                <div>
                  <span className="text-muted block">Service states:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {(profile.states_serviceable || []).map((s: string) => (
                      <span key={s} className="bg-border/30 px-1.5 py-0.5 rounded text-[10px]">{s}</span>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="text-muted block">Max project value:</span>
                  <p className="text-white font-bold">₹ {profile.max_project_value} Lakhs</p>
                </div>
                <Link 
                  href="/profile" 
                  className="w-full inline-block border border-border bg-background hover:bg-card-hover p-2 text-center text-[10px] font-bold uppercase text-accent transition"
                >
                  [ Edit Profile Specifications ]
                </Link>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <p className="text-muted leading-relaxed">
                  Provide your financial thresholds, active licenses, and capabilities to unlock target matches fit-scoring.
                </p>
                <Link 
                  href="/profile" 
                  className="w-full inline-block border border-accent bg-accent/5 hover:bg-accent hover:text-background p-2 text-center font-bold uppercase text-accent transition"
                >
                  [ Setup Profile Now ]
                </Link>
              </div>
            )}
          </div>

          {/* Telemetry Filters (Only visible on All Tenders tab) */}
          {activeTab === 'all' && (
            <div className="border border-border bg-card p-4 rounded">
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-border">
                <span className="text-sm font-bold uppercase tracking-wider text-accent flex items-center gap-1.5">
                  <Filter size={14} /> Feed Filters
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
                  className="text-[10px] text-muted hover:text-accent uppercase"
                >
                  [ Reset ]
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs uppercase text-muted mb-1">Keywords</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                      className="w-full text-xs bg-[#0c0f16] border border-border p-2 pr-8 rounded"
                      placeholder="Search title..."
                    />
                    <Search size={14} className="absolute right-2.5 top-2.5 text-muted" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs uppercase text-muted mb-1">Sort</label>
                  <select
                    value={sortBy}
                    onChange={(e) => { setSortBy(e.target.value); setPage(1); }}
                    className="w-full text-xs bg-[#0c0f16] border border-border p-2 rounded"
                  >
                    <option value="newest">Newest Ingested</option>
                    <option value="deadline">Deadline (Soonest)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs uppercase text-muted mb-1">Work Type</label>
                  <select
                    value={category}
                    onChange={(e) => { setCategory(e.target.value); setPage(1); }}
                    className="w-full text-xs bg-[#0c0f16] border border-border p-2 rounded"
                  >
                    <option value="">All Categories</option>
                    {CATEGORIES.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs uppercase text-muted mb-1">Value size</label>
                  <select
                    value={valueBucket}
                    onChange={(e) => { setValueBucket(e.target.value); setPage(1); }}
                    className="w-full text-xs bg-[#0c0f16] border border-border p-2 rounded"
                  >
                    <option value="">All Values</option>
                    {VALUE_BUCKETS.map(vb => (
                      <option key={vb} value={vb}>{vb}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs uppercase text-muted mb-1">Authority</label>
                  <select
                    value={authority}
                    onChange={(e) => { setAuthority(e.target.value); setPage(1); }}
                    className="w-full text-xs bg-[#0c0f16] border border-border p-2 rounded"
                  >
                    <option value="">All Authorities</option>
                    {AUTHORITIES.map(auth => (
                      <option key={auth} value={auth}>{auth.split('(')[0].trim()}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* Right column: Tenders dashboard */}
        <section className="lg:col-span-3 space-y-4">
          
          {/* Deadline Alerts Warning Banner */}
          {deadlineAlerts.length > 0 && (
            <div className="border border-red-500/30 bg-red-950/20 p-4 rounded text-xs text-red-400 space-y-2">
              <span className="font-bold uppercase tracking-wider flex items-center gap-1.5 text-red-300">
                <ShieldAlert size={14} className="animate-pulse" /> URGENT BID DEADLINE WARNINGS
              </span>
              <ul className="space-y-1.5 pl-4 list-disc">
                {deadlineAlerts.map(t => {
                  const daysLeft = Math.ceil((new Date(t.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                  return (
                    <li key={t.id}>
                      <Link href={`/tenders/${t.id}`} className="hover:underline font-bold uppercase text-red-200">
                        {t.title}
                      </Link>
                      <span className="text-muted"> — Closes in {daysLeft} days ({new Date(t.deadline).toLocaleDateString('en-IN')})</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Main Dashboard Navigation tabs */}
          <div className="flex border-b border-border pb-1">
            <button
              onClick={() => {
                if (profile) setActiveTab('matches');
                else alert('Please complete your profile to unlock fit-scoring matches.');
              }}
              className={`px-4 py-2 font-bold text-sm uppercase transition border-b-2 ${
                activeTab === 'matches' 
                  ? 'border-accent text-accent' 
                  : 'border-transparent text-muted hover:text-foreground'
              }`}
            >
              [ My Matches ]
            </button>
            <button
              onClick={() => setActiveTab('all')}
              className={`px-4 py-2 font-bold text-sm uppercase transition border-b-2 ${
                activeTab === 'all' 
                  ? 'border-accent text-accent' 
                  : 'border-transparent text-muted hover:text-foreground'
              }`}
            >
              [ All Tenders ({totalCount}) ]
            </button>
          </div>

          {/* TAB 1: MY MATCHES FEED */}
          {activeTab === 'matches' && (
            <div className="space-y-4">
              
              {/* Telemetry processing alerts */}
              {unscoredCount > 0 && (
                <div className="border border-accent/40 bg-accent/5 p-4 rounded flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-xs font-bold text-accent uppercase flex items-center gap-1">
                      <Cpu size={14} className="animate-spin" /> Unscored Tenders In Memory
                    </span>
                    <p className="text-xs text-muted leading-relaxed">
                      We detected {unscoredCount} new active energy tenders matching your profile categories. Trigger the AI scanner to evaluate fit.
                    </p>
                  </div>
                  
                  <button
                    disabled={scoping}
                    onClick={handleTriggerScoring}
                    className="w-full sm:w-auto flex-shrink-0 bg-accent text-background hover:bg-accent-hover px-4 py-2 text-xs font-bold uppercase rounded flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                  >
                    {scoping ? (
                      <>
                        <Loader2 className="animate-spin" size={12} /> SCANNING...
                      </>
                    ) : (
                      <>
                        <Sparkles size={12} /> RUN FIT SCAN
                      </>
                    )}
                  </button>
                </div>
              )}

              {loading && matches.length === 0 ? (
                <div className="border border-border bg-card p-12 text-center text-muted uppercase">
                  &gt;_ SCANNING DATABASES...
                </div>
              ) : matches.length === 0 ? (
                <div className="border border-border bg-card p-12 text-center text-muted space-y-4">
                  <p className="uppercase">No scored matches found in memory database.</p>
                  {unscoredCount === 0 && (
                    <p className="text-xs">
                      Try adding more states or categories in your Profile Wizard to match additional incoming tenders.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  
                  {/* Eligible Matches */}
                  {eligibleMatches.map((match) => (
                    <Link
                      key={match.id}
                      href={`/tenders/${match.tenders.id}`}
                      className="block border border-border bg-card p-4 rounded hover:bg-card-hover hover:border-accent/40 transition group"
                    >
                      <div className="flex justify-between items-start gap-4">
                        <div className="space-y-2 flex-grow">
                          <div className="flex flex-wrap items-center gap-2">
                            {/* Fit Score Badge */}
                            <span className={`text-[10px] font-bold border px-2 py-0.5 rounded ${getScoreBadgeColor(match.score)}`}>
                              FIT: {match.score}% ({match.verdict})
                            </span>
                            <span className="text-[10px] bg-border/40 text-foreground/80 px-2 py-0.5 rounded uppercase">
                              {match.tenders.work_category}
                            </span>
                            <span className="text-[10px] bg-[#1e293b] text-accent px-2 py-0.5 rounded font-bold uppercase">
                              {match.tenders.value_bucket}
                            </span>
                          </div>

                          <h3 className="text-sm md:text-base font-bold group-hover:text-accent transition uppercase leading-snug">
                            {match.tenders.title}
                          </h3>

                          {/* Fit Reason Highlights */}
                          <div className="text-xs space-y-1 pl-2 border-l border-border mt-2">
                            {match.reasons_for.slice(0, 2).map((reason, rIdx) => (
                              <p key={rIdx} className="text-muted flex items-start gap-1">
                                <span className="text-success font-bold font-mono">+</span>
                                <span>{reason}</span>
                              </p>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-muted pt-2">
                            <span>PUBLISHED: {new Date(match.tenders.publish_date).toLocaleDateString()}</span>
                            <span className="hidden sm:inline">|</span>
                            <span className={`inline-flex items-center px-1.5 py-0.5 border rounded ${getUrgencyColor(match.tenders.deadline_urgency)}`}>
                              DEADLINE: {new Date(match.tenders.deadline).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))}

                  {/* Ineligible Matches (Collapsed behind toggle) */}
                  {ineligibleMatches.length > 0 && (
                    <div className="pt-4 border-t border-border">
                      <button
                        onClick={() => setShowIneligible(!showIneligible)}
                        className="w-full flex items-center justify-between text-xs text-muted hover:text-foreground font-semibold uppercase py-2 bg-card-hover/20 px-3 rounded border border-border"
                      >
                        <span>[ {showIneligible ? 'Hide' : 'Show'} Ineligible Matches ({ineligibleMatches.length}) ]</span>
                        {showIneligible ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>

                      {showIneligible && (
                        <div className="space-y-4 mt-4">
                          {ineligibleMatches.map((match) => (
                            <Link
                              key={match.id}
                              href={`/tenders/${match.tenders.id}`}
                              className="block border border-border bg-card p-4 rounded hover:bg-card-hover opacity-50 hover:opacity-100 transition group"
                            >
                              <div className="space-y-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[10px] font-bold border border-muted text-muted bg-card px-2 py-0.5 rounded">
                                    FIT: {match.score}% ({match.verdict})
                                  </span>
                                  <span className="text-[10px] bg-border/40 text-foreground/80 px-2 py-0.5 rounded uppercase">
                                    {match.tenders.work_category}
                                  </span>
                                </div>
                                <h4 className="text-xs md:text-sm font-bold text-white group-hover:text-accent uppercase leading-snug">
                                  {match.tenders.title}
                                </h4>
                                <div className="text-xs space-y-1 pl-2 border-l border-red-900 mt-2">
                                  {match.reasons_against.slice(0, 2).map((reason, rIdx) => (
                                    <p key={rIdx} className="text-red-400 flex items-start gap-1">
                                      <span className="font-bold">-</span>
                                      <span>{reason}</span>
                                    </p>
                                  ))}
                                </div>
                              </div>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                </div>
              )}
            </div>
          )}

          {/* TAB 2: ALL TENDERS FEED (Stage 1 Feed) */}
          {activeTab === 'all' && (
            <div className="space-y-4">
              {loading && tenders.length === 0 ? (
                <div className="border border-border bg-card p-12 text-center text-muted uppercase">
                  &gt;_ STREAMING INGESTION FEED...
                </div>
              ) : tenders.length === 0 ? (
                <div className="border border-border bg-card p-12 text-center text-muted uppercase">
                  No matching records found.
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
                        className="block border border-border bg-card p-4 rounded hover:bg-card-hover hover:border-accent/40 transition group"
                      >
                        <div className="flex justify-between items-start gap-4">
                          <div className="space-y-2.5 flex-grow">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[10px] font-bold border border-accent bg-accent/5 px-2 py-0.5 text-accent rounded">
                                {tender.authority.split('(')[1]?.replace(')', '') || 'MANUAL'}
                              </span>
                              <span className="text-[10px] bg-border/40 text-foreground/80 px-2 py-0.5 rounded uppercase">
                                {tender.work_category}
                              </span>
                              <span className="text-[10px] bg-[#1e293b] text-accent px-2 py-0.5 rounded font-bold">
                                {tender.value_bucket}
                              </span>
                            </div>

                            <h3 className="text-sm md:text-base font-bold group-hover:text-accent transition uppercase leading-snug">
                              {tender.title}
                            </h3>

                            <p className="text-xs text-muted leading-relaxed line-clamp-2 md:line-clamp-3">
                              {tender.summary}
                            </p>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-muted">
                              <span>PUBLISHED: {new Date(tender.publish_date).toLocaleDateString()}</span>
                              <span className="hidden sm:inline">|</span>
                              <span className={`inline-flex items-center px-1.5 py-0.5 border rounded ${getUrgencyColor(tender.deadline_urgency)}`}>
                                DEADLINE: {new Date(tender.deadline).toLocaleDateString()}
                              </span>
                            </div>
                          </div>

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

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-border pt-4 text-xs">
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
            </div>
          )}

        </section>
      </div>

      {/* RLS / AI Honesty Disclaimer Footer */}
      <footer className="border-t border-border bg-card/30 py-4 mt-auto text-center text-[10px] text-muted">
        <p className="px-4">
          AI assessment based on tender summary. Always verify eligibility in the official tender document before bidding.
        </p>
      </footer>

      {/* Limit Upgrade Modal */}
      <UpgradeModal
        isOpen={isUpgradeOpen}
        onClose={() => setIsUpgradeOpen(false)}
        title="SCORING LIMIT EXHAUSTED"
        description={upgradeDescription || "You have reached your free monthly fit-scoring limit (10 evaluations). Upgrade to Pro to score matches dynamically."}
      />
    </div>
  );
}
