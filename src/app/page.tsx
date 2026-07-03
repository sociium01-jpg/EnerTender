'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { 
  Zap, 
  ArrowRight, 
  Database, 
  Cpu, 
  MessageSquare, 
  Award, 
  ShieldCheck 
} from 'lucide-react';

export default function LandingPage() {
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  // Interactive Parallax mouse-tilt tracker
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX - window.innerWidth / 2) / 60;
      const y = (e.clientY - window.innerHeight / 2) / 60;
      setMousePos({ x, y });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  return (
    <div className="flex flex-col min-h-screen bg-[#07090e] text-foreground font-mono overflow-hidden relative selection:bg-accent selection:text-background">
      
      {/* 3D Receding Wireframe Grid Landscape Background */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        
        {/* Horizon Radial Glow */}
        <div className="absolute top-[35%] left-1/2 -translate-x-1/2 w-[80vw] h-[40vw] bg-radial-glow opacity-30 blur-[80px]" />

        {/* 3D perspective grid container */}
        <div 
          className="absolute inset-0 origin-center transition-transform duration-200 ease-out"
          style={{
            perspective: '800px',
            transform: `rotateX(${65 + mousePos.y}deg) translateY(-80px) rotateZ(${-mousePos.x * 0.5}deg)`,
          }}
        >
          {/* receding lines grid */}
          <div className="w-[200vw] h-[200vh] -left-1/2 -top-1/2 absolute bg-grid-lines animate-grid-flow" />
        </div>

        {/* 3D Wind Mill & Solar Farm Vector Overlays */}
        <div className="absolute inset-x-0 bottom-0 top-[20%] flex justify-between px-10 md:px-24 items-end z-0">
          
          {/* Left Side: Turning Wind Turbines */}
          <div 
            className="flex items-end gap-12 transition-transform duration-300 ease-out"
            style={{
              transform: `translateX(${mousePos.x * 1.5}px) translateY(${mousePos.y * 1}px)`,
            }}
          >
            {/* Turbine 1 */}
            <svg width="120" height="240" viewBox="0 0 100 200" className="opacity-40 hover:opacity-85 transition">
              {/* Tower */}
              <polygon points="48,200 52,200 51,90 49,90" fill="rgba(226, 183, 20, 0.4)" stroke="rgba(226, 183, 20, 0.8)" strokeWidth="1" />
              {/* Blades Group */}
              <g className="animate-spin-turbine origin-[50px_90px]">
                {/* Hub */}
                <circle cx="50" cy="90" r="3" fill="#e2b714" />
                {/* Blade 1 */}
                <path d="M50,90 C49,60 50,20 51,20 C51.5,20 51,60 50,90 Z" fill="rgba(226, 183, 20, 0.7)" />
                {/* Blade 2 (Rotated 120deg) */}
                <path d="M50,90 C76,105 110.6,125 110.6,126.5 C110.1,127 76,106 50,90 Z" transform="rotate(120, 50, 90)" fill="rgba(226, 183, 20, 0.7)" />
                {/* Blade 3 (Rotated 240deg) */}
                <path d="M50,90 C24,105 -10.6,125 -10.6,126.5 C-10.1,127 24,106 50,90 Z" transform="rotate(240, 50, 90)" fill="rgba(226, 183, 20, 0.7)" />
              </g>
            </svg>

            {/* Turbine 2 (Smaller, Background) */}
            <svg width="80" height="160" viewBox="0 0 100 200" className="opacity-25 hidden sm:block">
              <polygon points="48,200 52,200 51,95 49,95" fill="rgba(226, 183, 20, 0.2)" stroke="rgba(226, 183, 20, 0.5)" strokeWidth="0.8" />
              <g className="animate-spin-turbine-fast origin-[50px_95px]">
                <circle cx="50" cy="95" r="2.5" fill="#e2b714" />
                <path d="M50,95 C49,70 50,30 51,30 C51.5,30 51,70 50,95 Z" fill="rgba(226, 183, 20, 0.5)" />
                <path d="M50,95 C76,110 110.6,130 110.6,131.5 C110.1,132 76,111 50,95 Z" transform="rotate(120, 50, 95)" fill="rgba(226, 183, 20, 0.5)" />
                <path d="M50,95 C24,110 -10.6,130 -10.6,131.5 C-10.1,132 24,111 50,95 Z" transform="rotate(240, 50, 95)" fill="rgba(226, 183, 20, 0.5)" />
              </g>
            </svg>
          </div>

          {/* Right Side: Angled Solar Panels Farm */}
          <div 
            className="flex items-end gap-6 transition-transform duration-300 ease-out"
            style={{
              transform: `translateX(${-mousePos.x * 1.5}px) translateY(${mousePos.y * 1}px)`,
            }}
          >
            <svg width="150" height="120" viewBox="0 0 150 120" className="opacity-30 hover:opacity-75 transition">
              {/* Solar Array Grid in Perspective */}
              <polygon points="10,110 70,60 140,60 90,110" fill="rgba(226, 183, 20, 0.15)" stroke="rgba(226, 183, 20, 0.6)" strokeWidth="1" />
              {/* Panel divisions */}
              <line x1="45" y1="110" x2="100" y2="60" stroke="rgba(226, 183, 20, 0.4)" strokeWidth="0.8" />
              <line x1="70" y1="110" x2="120" y2="60" stroke="rgba(226, 183, 20, 0.4)" strokeWidth="0.8" />
              <line x1="30" y1="90" x2="115" y2="90" stroke="rgba(226, 183, 20, 0.4)" strokeWidth="0.8" />
              <line x1="50" y1="75" x2="130" y2="75" stroke="rgba(226, 183, 20, 0.4)" strokeWidth="0.8" />
              {/* Support legs */}
              <line x1="50" y1="110" x2="50" y2="120" stroke="rgba(226, 183, 20, 0.6)" />
              <line x1="105" y1="60" x2="105" y2="90" stroke="rgba(226, 183, 20, 0.4)" />
            </svg>
          </div>
        </div>

        {/* Ambient Amber particles */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_30%,rgba(226,183,20,0.03)_1px,transparent_1px)] bg-[size:40px_40px] opacity-60" />
      </div>

      {/* Navigation Header */}
      <header className="border-b border-border bg-card/60 backdrop-blur-md px-4 py-3 sticky top-0 z-10 no-print">
        <div className="mx-auto max-w-7xl flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="text-xl font-bold text-accent tracking-wider font-mono">
              &gt;_ ENERTENDER
            </span>
          </div>
          <div className="flex items-center space-x-4">
            <Link 
              href="/login" 
              className="text-xs font-bold text-foreground hover:text-accent font-mono transition"
            >
              [ LOGIN ]
            </Link>
            <Link 
              href="/signup" 
              className="bg-accent text-background px-3 py-1.5 text-xs font-bold rounded font-mono hover:bg-accent-hover transition flex items-center gap-1"
            >
              [ START TRIAL ]
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section Container */}
      <main className="flex-grow flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="max-w-4xl w-full text-center space-y-8">
          
          {/* Online telemetry active notice */}
          <div className="inline-block border border-accent/40 bg-accent/5 px-4 py-1.5 rounded-full text-accent font-mono text-xs uppercase tracking-wider animate-pulse">
            :: SYSTEM ACTIVE - 7-DAY FREE TRIAL IN FULL TELEMETRY ::
          </div>
          
          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-white font-mono uppercase leading-none">
            AI-POWERED ELIGIBILITY ENGINE FOR <span className="text-accent">ENERGY TENDERS</span>
          </h1>

          <p className="max-w-2xl mx-auto text-sm sm:text-base text-muted font-mono leading-relaxed">
            Not a generic tender aggregator. EnerTender is an energy-vertical AI copilot that scores bid fit, builds pre-qualification checklists, and delivers directly to WhatsApp.
          </p>

          {/* CTA Group with trial callouts */}
          <div className="flex flex-col items-center gap-4 mt-8">
            <div className="flex flex-col sm:flex-row justify-center items-center gap-4 w-full max-w-lg">
              <Link 
                href="/signup" 
                className="w-full sm:w-auto flex-grow bg-accent text-background px-8 py-3.5 rounded font-bold font-mono text-sm hover:bg-accent-hover transition border border-accent shadow-md shadow-accent/20 flex items-center justify-center gap-2 uppercase"
              >
                Start 7-Day Free Trial <ArrowRight size={16} />
              </Link>
              <Link 
                href="/tenders" 
                className="w-full sm:w-auto border border-border bg-card hover:bg-card-hover text-foreground hover:text-accent px-8 py-3.5 rounded font-semibold font-mono text-sm transition text-center uppercase"
              >
                Access Tender Feed
              </Link>
            </div>
            
            <p className="text-[10px] text-muted flex items-center gap-1.5 uppercase font-mono">
              <ShieldCheck size={12} className="text-success" /> 7 days free trial. No charge until day 8. Cancel anytime in one click.
            </p>
          </div>

          {/* Value Props / Wedges Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-12 border-t border-border/60 mt-16 text-left">
            <div className="border border-border bg-card/45 backdrop-blur-sm p-5 rounded hover:border-accent/40 transition group">
              <div className="p-2 w-fit rounded bg-accent/5 border border-accent/20 text-accent mb-3 group-hover:bg-accent/10 transition">
                <Cpu size={18} />
              </div>
              <h3 className="text-accent font-mono font-bold mb-1.5 uppercase tracking-wide">
                1. AI Fit-Scoring
              </h3>
              <p className="text-xs text-muted font-mono leading-relaxed">
                Scores tenders against turnovers, electrical license, net worth, and technical experience in seconds.
              </p>
            </div>

            <div className="border border-border bg-card/45 backdrop-blur-sm p-5 rounded hover:border-accent/40 transition group">
              <div className="p-2 w-fit rounded bg-accent/5 border border-accent/20 text-accent mb-3 group-hover:bg-accent/10 transition">
                <Database size={18} />
              </div>
              <h3 className="text-accent font-mono font-bold mb-1.5 uppercase tracking-wide">
                2. Pre-Qual Checklists
              </h3>
              <p className="text-xs text-muted font-mono leading-relaxed">
                Compiles interactive checklists of CA certifications, deposits, forms, and red flags directly from summary text.
              </p>
            </div>

            <div className="border border-border bg-card/45 backdrop-blur-sm p-5 rounded hover:border-accent/40 transition group">
              <div className="p-2 w-fit rounded bg-accent/5 border border-accent/20 text-accent mb-3 group-hover:bg-accent/10 transition">
                <MessageSquare size={18} />
              </div>
              <h3 className="text-accent font-mono font-bold mb-1.5 uppercase tracking-wide">
                3. WhatsApp digests
              </h3>
              <p className="text-xs text-muted font-mono leading-relaxed">
                Get matching bids list and priority deadline alerts sent directly to your phone. Zero platform friction.
              </p>
            </div>
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card/30 py-6 text-center text-xs text-muted font-mono relative z-10 no-print">
        <div className="max-w-7xl mx-auto px-4">
          <p>© {new Date().getFullYear()} ENERTENDER. GEOGRAPHY WEDGE: TELANGANA + NATIONAL BODIES (SECI/NTPC/GeM) ONLY.</p>
          <p className="mt-1 text-red-500 text-[10px]">AI assessment based on tender summary. Always verify compliance specifications on official portals.</p>
        </div>
      </footer>

      {/* Dynamic Keyframe Injection and Custom styles */}
      <style jsx global>{`
        /* Receding Grid CSS Animation */
        .bg-grid-lines {
          background-image: 
            linear-gradient(to right, rgba(226, 183, 20, 0.08) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(226, 183, 20, 0.08) 1px, transparent 1px);
          background-size: 50px 50px;
        }

        .bg-radial-glow {
          background: radial-gradient(circle, rgba(226, 183, 20, 0.15) 0%, transparent 70%);
        }

        @keyframes gridFlow {
          0% { transform: translateY(0); }
          100% { transform: translateY(50px); }
        }

        .animate-grid-flow {
          animation: gridFlow 4s linear infinite;
        }

        /* Turbine Blade Rotations Keyframes */
        @keyframes spinTurbine {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        .animate-spin-turbine {
          animation: spinTurbine 12s linear infinite;
        }

        .animate-spin-turbine-fast {
          animation: spinTurbine 8s linear infinite;
        }
      `}</style>

    </div>
  );
}
