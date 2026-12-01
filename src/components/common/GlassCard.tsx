import React from 'react';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  variant?: 'default' | 'danger' | 'warning' | 'subtle';
  onClick?: () => void;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = '',
  variant = 'default',
  onClick,
}) => {
  const variantStyles = {
    default: 'bg-[#111827] border-[#233048]',
    subtle: 'bg-[#0f1624] border-[#1e293b]',
    warning: 'bg-[#1b1610] border-amber-500/40',
    danger: 'bg-[#1d1115] border-rose-500/45',
  }[variant];

  return (
    <div
      onClick={onClick}
      className={`rounded-xl border transition-colors duration-150 ${variantStyles} ${className}`}
    >
      {children}
    </div>
  );
};
