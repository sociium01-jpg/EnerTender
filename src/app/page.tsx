import Link from 'next/link';

export default function LandingPage() {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      {/* Navigation */}
      <header className="border-b border-border bg-card px-4 py-3 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="text-xl font-bold text-accent tracking-wider font-mono">
              &gt;_ ENERTENDER
            </span>
          </div>
          <div className="flex items-center space-x-4">
            <Link 
              href="/login" 
              className="text-sm font-semibold text-foreground hover:text-accent font-mono transition"
            >
              [ LOGIN ]
            </Link>
            <Link 
              href="/signup" 
              className="bg-accent text-background px-3 py-1.5 text-sm font-bold rounded font-mono hover:bg-accent-hover transition"
            >
              [ SIGN UP ]
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl w-full text-center space-y-8">
          <div className="inline-block border border-accent bg-accent/5 px-4 py-1.5 rounded-full text-accent font-mono text-xs uppercase tracking-wider animate-pulse">
            :: SYSTEM ONLINE - ACTIVE INGESTION IN TELEMETRY ::
          </div>
          
          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-white font-mono uppercase">
            AI-POWERED ELIGIBILITY ENGINE FOR <span className="text-accent">ENERGY TENDERS</span>
          </h1>

          <p className="max-w-2xl mx-auto text-lg text-muted font-mono leading-relaxed">
            Not a generic tender aggregator. EnerTender is an energy-vertical AI copilot that scores bid fit, builds pre-qualification checklists, and delivers directly to WhatsApp.
          </p>

          <div className="flex flex-col sm:flex-row justify-center items-center gap-4 mt-8">
            <Link 
              href="/tenders" 
              className="w-full sm:w-auto bg-accent text-background px-8 py-3 rounded font-bold font-mono text-base hover:bg-accent-hover transition border border-accent shadow-md shadow-accent/20"
            >
              ACCESS TENDER FEED &gt;
            </Link>
            <Link 
              href="/admin" 
              className="w-full sm:w-auto border border-border bg-card hover:bg-card-hover text-foreground hover:text-accent px-8 py-3 rounded font-semibold font-mono text-base transition"
            >
              ADMIN TELEMETRY
            </Link>
          </div>

          {/* Value Props / Wedges Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-12 border-t border-border mt-16 text-left">
            <div className="border border-border p-5 rounded bg-card/50 hover:border-accent/40 transition">
              <h3 className="text-accent font-mono font-bold mb-2 uppercase tracking-wide">
                1. Fit-Scoring
              </h3>
              <p className="text-sm text-muted font-mono">
                AI scores tenders against your turnover, certifications, and project experience in seconds.
              </p>
            </div>
            <div className="border border-border p-5 rounded bg-card/50 hover:border-accent/40 transition">
              <h3 className="text-accent font-mono font-bold mb-2 uppercase tracking-wide">
                2. Pre-Qual Checklists
              </h3>
              <p className="text-sm text-muted font-mono">
                AI-extracted requirements checklists. Ensure you meet criteria before spending resource on a bid.
              </p>
            </div>
            <div className="border border-border p-5 rounded bg-card/50 hover:border-accent/40 transition">
              <h3 className="text-accent font-mono font-bold mb-2 uppercase tracking-wide">
                3. WhatsApp Delivery
              </h3>
              <p className="text-sm text-muted font-mono">
                Get scored match notifications and checklists sent directly to your phone. Zero platform friction.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card/30 py-6 text-center text-xs text-muted font-mono">
        <div className="max-w-7xl mx-auto px-4">
          <p>© {new Date().getFullYear()} ENERTENDER. REGIONAL FOCUS: TELANGANA + SECI/NTPC/GeM ONLY.</p>
          <p className="mt-1 text-red-500">AI assessment based on tender summary. Always verify eligibility in official document.</p>
        </div>
      </footer>
    </div>
  );
}
