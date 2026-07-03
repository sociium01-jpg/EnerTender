'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { 
  Zap, 
  ArrowRight, 
  Database, 
  Cpu, 
  MessageSquare, 
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';

export default function LandingPage() {
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  // 3D Parallax Mouse Tracking
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX - window.innerWidth / 2) / 70;
      const y = (e.clientY - window.innerHeight / 2) / 70;
      setMousePos({ x, y });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  return (
    <div className="flex flex-col min-h-screen bg-[#030307] text-white overflow-hidden relative selection:bg-white selection:text-black">
      
      {/* 3D Immersive Apple-style Backdrop */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        
        {/* Soft, High-End Ambient Backlight Gradients (Apple/Google style) */}
        <div className="absolute top-[20%] left-[25%] -translate-x-1/2 -translate-y-1/2 w-[70vw] h-[70vw] rounded-full bg-[radial-gradient(circle,rgba(99,102,241,0.06)_0%,transparent_70%)] blur-3xl" />
        <div className="absolute top-[35%] left-[75%] -translate-x-1/2 -translate-y-1/2 w-[60vw] h-[60vw] rounded-full bg-[radial-gradient(circle,rgba(245,158,11,0.05)_0%,transparent_70%)] blur-3xl" />

        {/* 3D Receding Horizon Grid */}
        <div 
          className="absolute inset-0 origin-center transition-transform duration-300 ease-out"
          style={{
            perspective: '1000px',
            transform: `rotateX(${62 + mousePos.y}deg) translateY(-60px) rotateZ(${-mousePos.x * 0.4}deg)`,
          }}
        >
          {/* Subtle Receding Grid Mesh */}
          <div className="w-[200vw] h-[200vh] -left-1/2 -top-1/2 absolute bg-subtle-grid animate-grid-flow" />
        </div>

        {/* Interactive 3D Energy Silhouettes */}
        <div className="absolute inset-x-0 bottom-0 top-[25%] flex justify-between px-12 md:px-32 items-end z-0">
          
          {/* Left: Tilted windmills (neon line styling) */}
          <div 
            className="flex items-end gap-16 transition-transform duration-500 ease-out"
            style={{
              transform: `translateX(${mousePos.x * 2.5}px) translateY(${mousePos.y * 1.5}px)`,
            }}
          >
            {/* Turbine 1 */}
            <svg width="140" height="280" viewBox="0 0 100 200" className="opacity-30 hover:opacity-60 transition duration-300">
              <polygon points="49.2,200 50.8,200 50.3,90 49.7,90" fill="rgba(255, 255, 255, 0.15)" stroke="rgba(255, 255, 255, 0.4)" strokeWidth="0.5" />
              <g className="animate-spin-turbine origin-[50px_90px]">
                <circle cx="50" cy="90" r="2.5" fill="#ffffff" />
                <path d="M50,90 C49.5,70 50,20 50.5,20 C50.8,20 50.5,70 50,90 Z" fill="rgba(255, 255, 255, 0.4)" />
                <path d="M50,90 C76,105 110.6,125 110.6,126.5 C110.1,127 76,106 50,90 Z" transform="rotate(120, 50, 90)" fill="rgba(255, 255, 255, 0.4)" />
                <path d="M50,90 C24,105 -10.6,125 -10.6,126.5 C-10.1,127 24,106 50,90 Z" transform="rotate(240, 50, 90)" fill="rgba(255, 255, 255, 0.4)" />
              </g>
            </svg>

            {/* Turbine 2 */}
            <svg width="90" height="180" viewBox="0 0 100 200" className="opacity-20 hidden sm:block">
              <polygon points="49.3,200 50.7,200 50.2,95 49.8,95" fill="rgba(255, 255, 255, 0.1)" stroke="rgba(255, 255, 255, 0.25)" strokeWidth="0.4" />
              <g className="animate-spin-turbine-fast origin-[50px_95px]">
                <circle cx="50" cy="95" r="2" fill="#ffffff" />
                <path d="M50,95 C49.5,75 50,35 50.5,35 C50.8,35 50.5,75 50,95 Z" fill="rgba(255, 255, 255, 0.3)" />
                <path d="M50,95 C76,110 110.6,130 110.6,131.5 C110.1,132 76,111 50,95 Z" transform="rotate(120, 50, 95)" fill="rgba(255, 255, 255, 0.3)" />
                <path d="M50,95 C24,110 -10.6,130 -10.6,131.5 C-10.1,132 24,111 50,95 Z" transform="rotate(240, 50, 95)" fill="rgba(255, 255, 255, 0.3)" />
              </g>
            </svg>
          </div>

          {/* Right: Angled Solar Panels in Perspective */}
          <div 
            className="flex items-end gap-10 transition-transform duration-500 ease-out"
            style={{
              transform: `translateX(${-mousePos.x * 2.5}px) translateY(${mousePos.y * 1.5}px)`,
            }}
          >
            <svg width="180" height="140" viewBox="0 0 150 120" className="opacity-20 hover:opacity-50 transition duration-300">
              <polygon points="10,110 70,60 140,60 90,110" fill="rgba(255, 255, 255, 0.03)" stroke="rgba(255, 255, 255, 0.3)" strokeWidth="0.8" />
              <line x1="45" y1="110" x2="100" y2="60" stroke="rgba(255, 255, 255, 0.2)" strokeWidth="0.5" />
              <line x1="70" y1="110" x2="120" y2="60" stroke="rgba(255, 255, 255, 0.2)" strokeWidth="0.5" />
              <line x1="30" y1="90" x2="115" y2="90" stroke="rgba(255, 255, 255, 0.2)" strokeWidth="0.5" />
              <line x1="50" y1="75" x2="130" y2="75" stroke="rgba(255, 255, 255, 0.2)" strokeWidth="0.5" />
            </svg>
          </div>
        </div>

      </div>

      {/* Navigation Header */}
      <header className="border-b border-white/[0.06] bg-black/25 backdrop-blur-xl px-6 py-4 sticky top-0 z-10 no-print">
        <div className="mx-auto max-w-7xl flex items-center justify-between">
          <Link href="/" className="text-lg font-bold tracking-tight hover:opacity-90 transition">
            EnerTender
          </Link>
          <div className="flex items-center space-x-6 text-sm">
            <Link 
              href="/login" 
              className="text-white/60 hover:text-white font-medium transition"
            >
              Sign In
            </Link>
            <Link 
              href="/signup" 
              className="bg-white text-black px-4 py-2 rounded-full font-semibold hover:bg-white/90 transition shadow-lg shadow-white/5 text-xs"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow flex flex-col justify-center items-center py-16 px-6 relative z-10">
        <div className="max-w-4xl w-full text-center space-y-10">
          
          {/* Trial Pill Callout */}
          <div className="inline-flex items-center gap-1.5 border border-white/[0.08] bg-white/[0.03] backdrop-blur-md px-4 py-1.5 rounded-full text-white/80 text-xs tracking-wide font-medium shadow-inner">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            First 7 Days Free Trial
          </div>
          
          {/* Main Headline */}
          <h1 className="text-4xl sm:text-7xl font-bold tracking-tight text-white max-w-3xl mx-auto leading-[1.05] font-sans">
            AI eligibility engine for <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-orange-300 to-indigo-300">energy bids.</span>
          </h1>

          {/* Subtext */}
          <p className="max-w-xl mx-auto text-sm sm:text-base text-white/50 leading-relaxed font-sans font-normal">
            Verify turnovers, check electrical licenses, and generate interactive compliance checklists automatically. Scored and delivered directly to your WhatsApp.
          </p>

          {/* CTA Group */}
          <div className="flex flex-col items-center gap-4 pt-4">
            <div className="flex flex-col sm:flex-row justify-center items-center gap-4 w-full max-w-md">
              <Link 
                href="/signup" 
                className="w-full sm:w-auto flex-grow bg-white text-black hover:bg-white/90 py-3.5 px-8 rounded-full font-bold text-sm transition shadow-xl shadow-white/5 flex items-center justify-center gap-1.5"
              >
                Start Free Trial <ArrowRight size={14} />
              </Link>
              <Link 
                href="/tenders" 
                className="w-full sm:w-auto border border-white/[0.08] bg-white/[0.02] backdrop-blur-md hover:bg-white/[0.06] text-white py-3.5 px-8 rounded-full font-semibold text-sm transition"
              >
                Access Feed
              </Link>
            </div>
            
            <p className="text-[10px] text-white/40 flex items-center gap-1 uppercase font-medium">
              <ShieldCheck size={11} className="text-success mr-0.5" /> No commitment. Cancel anytime in one click.
            </p>
          </div>

          {/* Feature Grid with Google/Apple styling */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-16 border-t border-white/[0.06] mt-20 text-left">
            
            <div className="border border-white/[0.05] bg-white/[0.02] backdrop-blur-md p-6 rounded-2xl hover:border-white/[0.12] transition duration-300 group">
              <div className="p-2.5 w-fit rounded-xl bg-white/[0.03] border border-white/[0.06] text-white/90 mb-4 group-hover:bg-white/[0.06] transition duration-300">
                <Cpu size={16} />
              </div>
              <h3 className="text-sm font-semibold text-white/95 mb-1.5">
                AI Fit-Scoring
              </h3>
              <p className="text-xs text-white/40 leading-relaxed font-sans">
                Verifies bid suitability by matching complex tender specifications against company financials and qualifications.
              </p>
            </div>

            <div className="border border-white/[0.05] bg-white/[0.02] backdrop-blur-md p-6 rounded-2xl hover:border-white/[0.12] transition duration-300 group">
              <div className="p-2.5 w-fit rounded-xl bg-white/[0.03] border border-white/[0.06] text-white/90 mb-4 group-hover:bg-white/[0.06] transition duration-300">
                <Database size={16} />
              </div>
              <h3 className="text-sm font-semibold text-white/95 mb-1.5">
                Pre-Qual Checklists
              </h3>
              <p className="text-xs text-white/40 leading-relaxed font-sans">
                Assembles critical compliance checklists, financial instruments, timelines, and alert parameters automatically.
              </p>
            </div>

            <div className="border border-white/[0.05] bg-white/[0.02] backdrop-blur-md p-6 rounded-2xl hover:border-white/[0.12] transition duration-300 group">
              <div className="p-2.5 w-fit rounded-xl bg-white/[0.03] border border-white/[0.06] text-white/90 mb-4 group-hover:bg-white/[0.06] transition duration-300">
                <MessageSquare size={16} />
              </div>
              <h3 className="text-sm font-semibold text-white/95 mb-1.5">
                WhatsApp Delivery
              </h3>
              <p className="text-xs text-white/40 leading-relaxed font-sans">
                Delivers daily match listings and urgent high-fit deadline alerts directly to your phone for frictionless reviews.
              </p>
            </div>

          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.05] bg-black/40 py-8 text-center text-xs text-white/30 relative z-10 no-print font-sans">
        <div className="max-w-7xl mx-auto px-6">
          <p>© {new Date().getFullYear()} EnerTender. Regional wedge: Telangana + national bodies only.</p>
          <p className="mt-1 text-white/20 text-[10px]">AI evaluations are advisory. Always verify requirements in official tender documentation.</p>
        </div>
      </footer>

      {/* Styles */}
      <style jsx global>{`
        /* Receding Grid CSS Animation */
        .bg-subtle-grid {
          background-image: 
            linear-gradient(to right, rgba(255, 255, 255, 0.025) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255, 255, 255, 0.025) 1px, transparent 1px);
          background-size: 60px 60px;
        }

        @keyframes gridFlow {
          0% { transform: translateY(0); }
          100% { transform: translateY(60px); }
        }

        .animate-grid-flow {
          animation: gridFlow 5s linear infinite;
        }

        /* Turbine Blade Rotations */
        @keyframes spinTurbine {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        .animate-spin-turbine {
          animation: spinTurbine 16s linear infinite;
        }

        .animate-spin-turbine-fast {
          animation: spinTurbine 11s linear infinite;
        }
      `}</style>

    </div>
  );
}
