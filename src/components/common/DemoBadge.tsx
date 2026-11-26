import React from 'react';
import { Sparkles } from 'lucide-react';

interface DemoBadgeProps {
  label?: string;
  className?: string;
}

export const DemoBadge: React.FC<DemoBadgeProps> = ({ 
  label = 'SIMULATED DEMO', 
  className = '' 
}) => {
  return (
    <span 
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase tracking-wider bg-cyan-950/80 text-cyan-300 border border-cyan-500/40 shadow-sm ${className}`}
      title="This component displays simulated mock telemetry for academic prototype demonstration only"
    >
      <Sparkles className="w-2.5 h-2.5 text-cyan-400" />
      {label}
    </span>
  );
};
