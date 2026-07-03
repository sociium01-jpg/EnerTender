'use client';

import { X, Award, ShieldAlert, Sparkles, CheckCircle2 } from 'lucide-react';

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
}

export default function UpgradeModal({
  isOpen,
  onClose,
  title = "LIMIT EXHAUSTED",
  description = "You have reached your free monthly quota limits. Upgrade to EnerTender Pro to unlock full bid telemetry."
}: UpgradeModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 font-mono">
      <div className="w-full max-w-md bg-card border border-border rounded shadow-lg shadow-accent/10 overflow-hidden relative">
        
        {/* Header */}
        <div className="border-b border-border bg-card-hover px-4 py-3 flex items-center justify-between">
          <span className="text-xs font-bold text-accent flex items-center gap-1.5">
            <ShieldAlert size={14} /> [ {title} ]
          </span>
          <button 
            onClick={onClose}
            className="text-muted hover:text-foreground p-1 transition"
          >
            <X size={14} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex p-3 rounded-full bg-accent/5 border border-accent/20 text-accent mb-2">
              <Sparkles size={24} className="animate-pulse" />
            </div>
            <p className="text-sm text-foreground leading-relaxed">
              {description}
            </p>
          </div>

          {/* Pro Benefits */}
          <div className="border border-border/80 rounded bg-background p-4 space-y-3">
            <span className="text-[10px] font-bold text-accent uppercase tracking-wider block border-b border-border pb-1">
              ENERTENDER PRO ADVANTAGES
            </span>
            <ul className="space-y-2 text-xs">
              <li className="flex items-start gap-2 text-foreground">
                <CheckCircle2 size={12} className="text-success mt-0.5 flex-shrink-0" />
                <span>Unlimited AI Fit-Scoring for all new tenders</span>
              </li>
              <li className="flex items-start gap-2 text-foreground">
                <CheckCircle2 size={12} className="text-success mt-0.5 flex-shrink-0" />
                <span>Unlimited interactive pre-qualification checklists</span>
              </li>
              <li className="flex items-start gap-2 text-foreground">
                <CheckCircle2 size={12} className="text-success mt-0.5 flex-shrink-0" />
                <span>Real-time WhatsApp match notifications & checklist delivery</span>
              </li>
              <li className="flex items-start gap-2 text-foreground">
                <CheckCircle2 size={12} className="text-success mt-0.5 flex-shrink-0" />
                <span>Full PDF document deep-parsing for details extraction</span>
              </li>
            </ul>
          </div>

          <div className="text-center">
            <div className="text-lg font-bold text-white mb-1">
              ₹ 4,999 <span className="text-xs text-muted font-normal">/ month</span>
            </div>
            <p className="text-[10px] text-muted">Plus GST. Standard billing cycles apply.</p>
          </div>
        </div>

        {/* Action Button */}
        <div className="border-t border-border bg-card-hover p-4 flex gap-2">
          <button
            onClick={onClose}
            className="flex-grow border border-border bg-background hover:bg-card-hover text-muted hover:text-foreground py-2 text-xs font-bold rounded uppercase transition"
          >
            [ Stay on Free ]
          </button>
          <button
            disabled
            className="flex-grow bg-accent/40 text-background py-2 text-xs font-bold rounded uppercase cursor-not-allowed select-none flex items-center justify-center gap-1.5"
            title="Billing integrations are currently offline."
          >
            <Award size={12} /> Coming Soon
          </button>
        </div>
      </div>
    </div>
  );
}
