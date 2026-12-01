import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'info' | 'success' | 'warning' | 'danger' | 'neutral';
  size?: 'sm' | 'md';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'md',
  className = '',
}) => {
  const colors = {
    success: 'bg-emerald-950/60 text-emerald-400 border-emerald-700/50',
    warning: 'bg-amber-950/60 text-amber-400 border-amber-700/50',
    danger: 'bg-rose-950/60 text-rose-400 border-rose-700/50',
    info: 'bg-sky-950/60 text-sky-400 border-sky-700/50',
    neutral: 'bg-slate-800/80 text-slate-300 border-slate-700',
  }[variant];

  const sizing = size === 'sm' ? 'text-[11px] px-2 py-0.5' : 'text-xs px-2.5 py-0.5';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border font-mono font-medium uppercase tracking-wide ${colors} ${sizing} ${className}`}
    >
      {children}
    </span>
  );
};
