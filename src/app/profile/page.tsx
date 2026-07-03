'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { ArrowLeft, ArrowRight, Check, Loader2, Save, User } from 'lucide-react';

const CATEGORIES = ["Solar EPC", "Transmission", "O&M", "Supply — Equipment", "Metering", "Civil", "Other"];
const STATES = ["Telangana", "National", "Andhra Pradesh", "Maharashtra", "Karnataka", "Tamil Nadu", "Gujarat", "Delhi"];
const ENTITY_TYPES = ["Private Limited", "Public Limited", "Partnership", "Sole Proprietorship", "JV Consortium"];
const LICENSE_CLASSES = ["Class A", "Class B", "Class C", "None / N/A"];

function ProfileWizardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const stepParam = searchParams.get('step');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [session, setSession] = useState<any>(null);
  const [currentStep, setCurrentStep] = useState(1);
  const [dbVersion, setDbVersion] = useState(1);

  // --- Profile Fields State ---
  // Step 1: Basics
  const [companyName, setCompanyName] = useState('');
  const [entityType, setEntityType] = useState('');
  const [state, setState] = useState('');
  const [yearsOperating, setYearsOperating] = useState<number | ''>('');

  // Step 2: Financials
  const [turnoverFy1, setTurnoverFy1] = useState<number | ''>('');
  const [turnoverFy2, setTurnoverFy2] = useState<number | ''>('');
  const [turnoverFy3, setTurnoverFy3] = useState<number | ''>('');
  const [netWorth, setNetWorth] = useState<number | ''>('');

  // Step 3: Capabilities
  const [workCategories, setWorkCategories] = useState<string[]>([]);
  const [maxProjectValue, setMaxProjectValue] = useState<number | ''>('');
  const [teamSize, setTeamSize] = useState<number | ''>('');
  const [statesServiceable, setStatesServiceable] = useState<string[]>([]);

  // Step 4: Credentials
  const [licenseClass, setLicenseClass] = useState('');
  const [licenseState, setLicenseState] = useState('');
  const [isoCerts, setIsoCerts] = useState<string[]>([]);
  const [mnreRegistered, setMnreRegistered] = useState(false);
  const [hasGst, setHasGst] = useState(false);
  const [hasEpf, setHasEpf] = useState(false);
  const [hasEsi, setHasEsi] = useState(false);
  const [pastGovClients, setPastGovClients] = useState<string[]>([]);
  const [pastProjects, setPastProjects] = useState<{ name: string; value: number }[]>([
    { name: '', value: 0 },
    { name: '', value: 0 },
    { name: '', value: 0 }
  ]);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // URL step routing
  useEffect(() => {
    if (stepParam) {
      const parsedStep = parseInt(stepParam);
      if (parsedStep >= 1 && parsedStep <= 4) {
        setCurrentStep(parsedStep);
      }
    }
  }, [stepParam]);

  // Auth session verification & fetch profile
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push('/login');
      } else {
        setSession(session);
      }
    });
  }, [router]);

  const fetchProfile = useCallback(async () => {
    if (!session) return;
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('company_profiles')
        .select('*')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setCompanyName(data.company_name);
        setEntityType(data.entity_type);
        setState(data.state);
        setYearsOperating(data.years_operating);
        setTurnoverFy1(data.turnover_fy1);
        setTurnoverFy2(data.turnover_fy2);
        setTurnoverFy3(data.turnover_fy3);
        setNetWorth(data.net_worth || '');
        setWorkCategories(data.work_categories || []);
        setMaxProjectValue(data.max_project_value);
        setTeamSize(data.team_size);
        setStatesServiceable(data.states_serviceable || []);
        setDbVersion(data.profile_version || 1);

        // Credentials & certifications mapping
        const certs = data.certifications || {};
        setLicenseClass(certs.license_class || '');
        setLicenseState(certs.license_state || '');
        setIsoCerts(certs.iso_certs || []);
        setMnreRegistered(!!certs.mnre_registered);
        setHasGst(!!certs.has_gst);
        setHasEpf(!!certs.has_epf);
        setHasEsi(!!certs.has_esi);
        setPastGovClients(certs.past_gov_clients || []);
        
        const projects = Array.isArray(data.past_projects) && data.past_projects.length > 0
          ? data.past_projects
          : [{ name: '', value: 0 }, { name: '', value: 0 }, { name: '', value: 0 }];
        setPastProjects(projects as any);
      }
    } catch (err) {
      console.error('Error fetching profile:', err);
    } finally {
      setLoading(true); // Wait, loading should set to false! Corrected below.
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (session) {
      fetchProfile();
    }
  }, [session, fetchProfile]);

  // Calculate completeness percentage (each step weighted 25% max)
  const calculateCompleteness = (): number => {
    let score = 0;
    
    // Step 1: Basics (25%)
    if (companyName) score += 6.25;
    if (entityType) score += 6.25;
    if (state) score += 6.25;
    if (yearsOperating !== '') score += 6.25;

    // Step 2: Financials (25%)
    if (turnoverFy1 !== '') score += 8.33;
    if (turnoverFy2 !== '') score += 8.33;
    if (turnoverFy3 !== '') score += 8.34;

    // Step 3: Capabilities (25%)
    if (workCategories.length > 0) score += 6.25;
    if (maxProjectValue !== '') score += 6.25;
    if (teamSize !== '') score += 6.25;
    if (statesServiceable.length > 0) score += 6.25;

    // Step 4: Credentials (25%)
    if (licenseClass) score += 4.16;
    if (isoCerts.length > 0) score += 4.16;
    if (mnreRegistered) score += 4.16;
    if (hasGst) score += 4.16;
    if (pastGovClients.length > 0) score += 4.16;
    if (pastProjects.some(p => p.name && p.value > 0)) score += 4.2;

    return Math.min(100, Math.round(score));
  };

  const handleSave = async () => {
    if (!session) return;
    setSaving(true);
    setMessage(null);
    setError(null);

    // Validate minimum basics before saving
    if (!companyName || !entityType || !state || yearsOperating === '' || turnoverFy1 === '' || turnoverFy2 === '' || turnoverFy3 === '' || maxProjectValue === '' || teamSize === '') {
      setError('Please fill out all mandatory numeric and text fields before saving.');
      setSaving(false);
      return;
    }

    try {
      const completenessPct = calculateCompleteness();
      const nextVersion = dbVersion + 1;

      const certificationsJson = {
        license_class: licenseClass,
        license_state: licenseState,
        iso_certs: isoCerts,
        mnre_registered: mnreRegistered,
        has_gst: hasGst,
        has_epf: hasEpf,
        has_esi: hasEsi,
        past_gov_clients: pastGovClients
      };

      const { error: saveErr } = await supabase
        .from('company_profiles')
        .upsert({
          user_id: session.user.id,
          company_name: companyName,
          entity_type: entityType,
          state,
          years_operating: Number(yearsOperating),
          turnover_fy1: Number(turnoverFy1),
          turnover_fy2: Number(turnoverFy2),
          turnover_fy3: Number(turnoverFy3),
          net_worth: netWorth !== '' ? Number(netWorth) : null,
          work_categories: workCategories,
          max_project_value: Number(maxProjectValue),
          team_size: Number(teamSize),
          states_serviceable: statesServiceable,
          certifications: certificationsJson,
          past_projects: pastProjects.filter(p => p.name.trim() !== ''),
          completeness_pct: completenessPct,
          profile_version: nextVersion,
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id' });

      if (saveErr) throw saveErr;

      setDbVersion(nextVersion);
      setMessage(`Profile saved successfully (Version ${nextVersion}). Cached AI fit-scores invalidated.`);
      router.refresh();
    } catch (err: any) {
      setError(err.message || 'Failed to save company profile.');
    } finally {
      setSaving(false);
    }
  };

  // Toggle multi-selects helper
  const handleToggleCategory = (cat: string) => {
    setWorkCategories(prev => 
      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
    );
  };

  const handleToggleState = (st: string) => {
    setStatesServiceable(prev => 
      prev.includes(st) ? prev.filter(s => s !== st) : [...prev, st]
    );
  };

  const handlePastProjectChange = (idx: number, field: 'name' | 'value', val: string) => {
    setPastProjects(prev => {
      const copy = [...prev];
      if (field === 'name') copy[idx].name = val;
      else copy[idx].value = val === '' ? 0 : Number(val);
      return copy;
    });
  };

  const completeness = calculateCompleteness();

  if (loading) {
    return (
      <div className="flex min-h-screen bg-background items-center justify-center text-foreground font-mono">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="animate-spin text-accent" size={32} />
          <span>&gt;_ OPENING profile CONFIGURATION CHANNELS...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground font-mono">
      {/* Navbar */}
      <header className="border-b border-border bg-card px-4 py-3 sticky top-0 z-10">
        <div className="mx-auto max-w-7xl flex items-center justify-between">
          <Link href="/tenders" className="flex items-center gap-1.5 text-xs text-muted hover:text-accent font-semibold uppercase">
            <ArrowLeft size={14} /> Back to dashboard
          </Link>
          <span className="text-xl font-bold text-accent tracking-wider">
            &gt;_ PROFILE_WIZARD
          </span>
          <button
            disabled={saving}
            onClick={handleSave}
            className="flex items-center gap-1.5 bg-accent text-background px-3 py-1.5 rounded text-xs font-bold uppercase hover:bg-accent-hover transition disabled:opacity-50"
          >
            {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
            [ SAVE PROFILE ]
          </button>
        </div>
      </header>

      {/* Main layout */}
      <main className="mx-auto max-w-3xl w-full p-4 md:py-8 space-y-6">
        
        {/* Profile Completeness Telemetry */}
        <section className="border border-border bg-card p-4 rounded flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[10px] text-muted uppercase">Configuration completeness</span>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold text-white">{completeness}%</span>
              <span className="text-xs text-muted font-bold">
                (V{dbVersion}) {completeness >= 80 ? ':: HIGH MATCH READY' : ':: ADD MORE DATA FOR BETTER SCORING'}
              </span>
            </div>
          </div>
          
          <div className="flex-grow max-w-md h-2 bg-background border border-border rounded overflow-hidden">
            <div 
              className="h-full bg-accent transition-all duration-300"
              style={{ width: `${completeness}%` }}
            />
          </div>
        </section>

        {/* Wizard Steps Navigation tabs */}
        <nav className="flex justify-between border border-border bg-card rounded overflow-hidden text-xs">
          {[1, 2, 3, 4].map(step => (
            <button
              key={step}
              onClick={() => setCurrentStep(step)}
              className={`flex-grow py-3 text-center font-bold uppercase transition ${
                currentStep === step 
                  ? 'bg-accent text-background border-b-2 border-accent-hover' 
                  : 'hover:bg-card-hover text-muted hover:text-foreground'
              }`}
            >
              {step}. {step === 1 ? 'Basics' : step === 2 ? 'Financials' : step === 3 ? 'Capabilities' : 'Credentials'}
            </button>
          ))}
        </nav>

        {/* Wizard Form Panels */}
        <div className="border border-border bg-card p-6 rounded space-y-6">
          {error && (
            <div className="rounded border border-red-500/20 bg-red-950/20 p-3 text-xs text-red-400">
              {error}
            </div>
          )}
          {message && (
            <div className="rounded border border-green-500/20 bg-green-950/20 p-3 text-xs text-green-400">
              {message}
            </div>
          )}

          {/* STEP 1: BASICS */}
          {currentStep === 1 && (
            <div className="space-y-4 text-xs">
              <h3 className="text-sm font-bold uppercase text-accent border-b border-border/60 pb-1">1. Company Basics</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-muted uppercase mb-1">Company Registered Name*</label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full bg-[#0c0f16] border border-border p-2 rounded text-white"
                    placeholder="e.g. Solar Contractors Pvt Ltd"
                  />
                </div>
                <div>
                  <label className="block text-muted uppercase mb-1">Entity Type*</label>
                  <select
                    value={entityType}
                    onChange={(e) => setEntityType(e.target.value)}
                    className="w-full bg-[#0c0f16] border border-border p-2 rounded text-white"
                  >
                    <option value="">Select Entity Type</option>
                    {ENTITY_TYPES.map(type => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-muted uppercase mb-1">Registered Headquarter State*</label>
                  <select
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="w-full bg-[#0c0f16] border border-border p-2 rounded text-white"
                  >
                    <option value="">Select State</option>
                    {STATES.filter(s => s !== 'National').map(st => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-muted uppercase mb-1">Years Operating*</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={yearsOperating}
                    onChange={(e) => setYearsOperating(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full bg-[#0c0f16] border border-border p-2 rounded text-white"
                    placeholder="e.g. 5"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: FINANCIALS */}
          {currentStep === 2 && (
            <div className="space-y-4 text-xs">
              <h3 className="text-sm font-bold uppercase text-accent border-b border-border/60 pb-1">2. Financial Disclosures</h3>
              <p className="text-muted leading-relaxed">
                Provide company annual turnover and net worth. Values should be in INR Lakhs (e.g. 1 Crore = 100 Lakhs).
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-muted uppercase mb-1">Turnover FY 2024-25* (Lakhs)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={turnoverFy1}
                    onChange={(e) => setTurnoverFy1(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full bg-[#0c0f16] border border-border p-2 rounded text-white font-bold"
                    placeholder="e.g. 500"
                  />
                </div>
                <div>
                  <label className="block text-muted uppercase mb-1">Turnover FY 2023-24* (Lakhs)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={turnoverFy2}
                    onChange={(e) => setTurnoverFy2(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full bg-[#0c0f16] border border-border p-2 rounded text-white font-bold"
                    placeholder="e.g. 420"
                  />
                </div>
                <div>
                  <label className="block text-muted uppercase mb-1">Turnover FY 2022-23* (Lakhs)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={turnoverFy3}
                    onChange={(e) => setTurnoverFy3(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full bg-[#0c0f16] border border-border p-2 rounded text-white font-bold"
                    placeholder="e.g. 300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-muted uppercase mb-1">Current Corporate Net Worth (Lakhs) - Optional</label>
                <input
                  type="number"
                  min={0}
                  value={netWorth}
                  onChange={(e) => setNetWorth(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full bg-[#0c0f16] border border-border p-2 rounded text-white"
                  placeholder="e.g. 150"
                />
              </div>
            </div>
          )}

          {/* STEP 3: CAPABILITIES */}
          {currentStep === 3 && (
            <div className="space-y-4 text-xs">
              <h3 className="text-sm font-bold uppercase text-accent border-b border-border/60 pb-1">3. Operational Capabilities</h3>
              
              {/* Category Selects */}
              <div className="space-y-2">
                <label className="block text-muted uppercase">Target Work Categories (Select all that apply)*</label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map(cat => {
                    const active = workCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => handleToggleCategory(cat)}
                        className={`px-3 py-1.5 rounded border text-xs font-bold transition ${
                          active 
                            ? 'border-accent bg-accent/10 text-accent' 
                            : 'border-border bg-[#0c0f16] text-muted hover:text-foreground'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-muted uppercase mb-1">Max Single Project Handled (Lakhs)*</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={maxProjectValue}
                    onChange={(e) => setMaxProjectValue(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full bg-[#0c0f16] border border-border p-2 rounded text-white"
                    placeholder="e.g. 300"
                  />
                </div>
                <div>
                  <label className="block text-muted uppercase mb-1">Total Team Size / Engineers*</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={teamSize}
                    onChange={(e) => setTeamSize(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full bg-[#0c0f16] border border-border p-2 rounded text-white"
                    placeholder="e.g. 15"
                  />
                </div>
              </div>

              {/* Serviceable States */}
              <div className="space-y-2">
                <label className="block text-muted uppercase">Serviceable Regions / States (Select all that apply)*</label>
                <div className="flex flex-wrap gap-2">
                  {STATES.map(st => {
                    const active = statesServiceable.includes(st);
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleToggleState(st)}
                        className={`px-3 py-1.5 rounded border text-xs font-bold transition ${
                          active 
                            ? 'border-accent bg-accent/10 text-accent' 
                            : 'border-border bg-[#0c0f16] text-muted hover:text-foreground'
                        }`}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: CREDENTIALS */}
          {currentStep === 4 && (
            <div className="space-y-5 text-xs">
              <h3 className="text-sm font-bold uppercase text-accent border-b border-border/60 pb-1">4. Licensing & Past Projects</h3>
              
              {/* Licenses */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-muted uppercase mb-1">Electrical License Class</label>
                  <select
                    value={licenseClass}
                    onChange={(e) => setLicenseClass(e.target.value)}
                    className="w-full bg-[#0c0f16] border border-border p-2 rounded text-white"
                  >
                    <option value="">Select Class</option>
                    {LICENSE_CLASSES.map(cls => (
                      <option key={cls} value={cls}>{cls}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-muted uppercase mb-1">Electrical License Issuing State</label>
                  <select
                    value={licenseState}
                    onChange={(e) => setLicenseState(e.target.value)}
                    className="w-full bg-[#0c0f16] border border-border p-2 rounded text-white"
                  >
                    <option value="">Select State</option>
                    {STATES.filter(s => s !== 'National').map(st => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Checkboxes */}
              <div className="border border-border p-4 bg-[#0c0f16] rounded space-y-3">
                <span className="block font-bold text-muted uppercase border-b border-border pb-1">Tax & Government Registrations</span>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer hover:text-accent">
                    <input
                      type="checkbox"
                      checked={mnreRegistered}
                      onChange={(e) => setMnreRegistered(e.target.checked)}
                      className="rounded text-accent focus:ring-accent border-border"
                    />
                    <span>MNRE/ALMM Solar Panel Manufacturer Registration</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer hover:text-accent">
                    <input
                      type="checkbox"
                      checked={hasGst}
                      onChange={(e) => setHasGst(e.target.checked)}
                      className="rounded text-accent focus:ring-accent border-border"
                    />
                    <span>Active GST Registration</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer hover:text-accent">
                    <input
                      type="checkbox"
                      checked={hasEpf}
                      onChange={(e) => setHasEpf(e.target.checked)}
                      className="rounded text-accent focus:ring-accent border-border"
                    />
                    <span>Active EPF Registration (Provident Fund)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer hover:text-accent">
                    <input
                      type="checkbox"
                      checked={hasEsi}
                      onChange={(e) => setHasEsi(e.target.checked)}
                      className="rounded text-accent focus:ring-accent border-border"
                    />
                    <span>Active ESI Registration (Employee Insurance)</span>
                  </label>
                </div>
              </div>

              {/* ISO Certs Multi-select */}
              <div className="space-y-2">
                <label className="block text-muted uppercase">ISO Certifications Handled (Hold Ctrl/Cmd to select multiple)</label>
                <select
                  multiple
                  value={isoCerts}
                  onChange={(e) => {
                    const options = e.target.options;
                    const value: string[] = [];
                    for (let i = 0; i < options.length; i++) {
                      if (options[i].selected) value.push(options[i].value);
                    }
                    setIsoCerts(value);
                  }}
                  className="w-full bg-[#0c0f16] border border-border p-2 rounded h-20 text-white"
                >
                  <option value="ISO 9001">ISO 9001 (Quality Management)</option>
                  <option value="ISO 14001">ISO 14001 (Environmental)</option>
                  <option value="ISO 45001">ISO 45001 (Occupational Health)</option>
                </select>
              </div>

              {/* Past government clients */}
              <div className="space-y-2">
                <label className="block text-muted uppercase">Select Past Government Clients served</label>
                <div className="flex flex-wrap gap-2">
                  {["SECI", "NTPC", "TSSPDCL", "TSREDCO", "PGCIL", "State Discoms"].map(client => {
                    const active = pastGovClients.includes(client);
                    return (
                      <button
                        type="button"
                        key={client}
                        onClick={() => setPastGovClients(prev => 
                          prev.includes(client) ? prev.filter(c => c !== client) : [...prev, client]
                        )}
                        className={`px-2.5 py-1 rounded border text-[10px] font-mono transition ${
                          active ? 'border-accent text-accent bg-accent/5' : 'border-border text-muted hover:text-foreground'
                        }`}
                      >
                        {client}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Largest Completed Projects */}
              <div className="space-y-3">
                <label className="block text-muted uppercase font-bold border-b border-border pb-1">Three Largest Completed Projects</label>
                
                {pastProjects.map((proj, idx) => (
                  <div key={idx} className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <label className="block text-[10px] text-muted uppercase mb-0.5">Project Name #{idx+1}</label>
                      <input
                        type="text"
                        value={proj.name}
                        onChange={(e) => handlePastProjectChange(idx, 'name', e.target.value)}
                        placeholder="e.g. 5MW Grid Connected Rooftop Solar"
                        className="w-full bg-[#0c0f16] border border-border p-2 rounded text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-muted uppercase mb-0.5">Value (Lakhs) #{idx+1}</label>
                      <input
                        type="number"
                        min={0}
                        value={proj.value || ''}
                        onChange={(e) => handlePastProjectChange(idx, 'value', e.target.value)}
                        className="w-full bg-[#0c0f16] border border-border p-2 rounded text-white"
                        placeholder="e.g. 250"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer controls inside card */}
        <div className="flex justify-between items-center bg-card border border-border p-4 rounded">
          <button
            type="button"
            disabled={currentStep <= 1}
            onClick={() => setCurrentStep(prev => Math.max(1, prev - 1))}
            className="flex items-center gap-1 border border-border bg-background hover:bg-card-hover px-4 py-2 rounded text-xs font-bold uppercase transition disabled:opacity-30"
          >
            <ArrowLeft size={12} /> [ Back ]
          </button>
          
          <span className="text-xs text-muted uppercase font-bold">Step {currentStep} of 4</span>

          {currentStep < 4 ? (
            <button
              type="button"
              onClick={() => setCurrentStep(prev => Math.min(4, prev + 1))}
              className="flex items-center gap-1 bg-accent text-background hover:bg-accent-hover px-4 py-2 rounded text-xs font-bold uppercase transition"
            >
              [ Next ] <ArrowRight size={12} />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="flex items-center gap-1 bg-accent text-background hover:bg-accent-hover px-4 py-2 rounded text-xs font-bold uppercase transition disabled:opacity-50"
            >
              {saving ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
              [ FINISH & SAVE ]
            </button>
          )}
        </div>
      </main>

      {/* RLS / AI Honesty Footer */}
      <footer className="border-t border-border bg-card/30 py-4 mt-auto text-center text-[10px] text-muted">
        <p className="px-4">
          Provide accurate disclosures. Fit-scoring profiles are evaluated defensively based on official compliance specifications.
        </p>
      </footer>
    </div>
  );
}

export default function ProfileWizard() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen bg-background items-center justify-center text-foreground font-mono">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="animate-spin text-accent" size={32} />
          <span>&gt;_ OPENING profile CONFIGURATION CHANNELS...</span>
        </div>
      </div>
    }>
      <ProfileWizardContent />
    </Suspense>
  );
}
