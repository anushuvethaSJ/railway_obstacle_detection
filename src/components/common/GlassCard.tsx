import React from 'react';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  variant?: 'default' | 'glow' | 'danger' | 'warning' | 'subtle';
  onClick?: () => void;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = '',
  variant = 'default',
  onClick
}) => {
  const getVariantClass = () => {
    switch (variant) {
      case 'glow':
        return 'glass-panel-glow border-cyan-500/30';
      case 'danger':
        return 'glass-panel-danger border-rose-500/40 shadow-glow-red';
      case 'warning':
        return 'glass-panel-warning border-amber-500/40 shadow-glow-amber';
      case 'subtle':
        return 'glass-panel-subtle border-slate-700/40';
      case 'default':
      default:
        return 'glass-panel border-cyan-500/20';
    }
  };

  return (
    <div
      onClick={onClick}
      className={`rounded-xl transition-all duration-300 relative overflow-hidden ${getVariantClass()} ${className}`}
    >
      {children}
    </div>
  );
};
