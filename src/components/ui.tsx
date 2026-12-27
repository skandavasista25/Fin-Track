import React from 'react';
import { X } from 'lucide-react';

export const Background = () => <div className="bg-scene" aria-hidden />;

export const Card = ({ title, right, children, className = '', pad = true }: {
  title?: string; right?: React.ReactNode; children: React.ReactNode; className?: string; pad?: boolean;
}) => (
  <section className={`card overflow-hidden ${className}`}>
    {title && (
      <div className="card-head">
        <span className="micro">{title}</span>
        <span>{right}</span>
      </div>
    )}
    <div className={pad ? 'p-4' : title ? 'pt-2' : ''}>{children}</div>
  </section>
);

export const Empty = ({ text, action }: { text: string; action?: React.ReactNode }) => (
  <div className="py-8 text-center">
    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-lg text-lg font-bold"
      style={{ background: 'var(--raised)', border: '1px solid var(--border)', color: 'var(--primary)' }}>₹</div>
    <p className="text-sm" style={{ color: 'var(--muted)' }}>{text}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Modal = ({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) => (
  <div className="modal-backdrop" onClick={onClose}>
    <div className="card fade-in w-full max-w-lg" role="dialog" aria-modal="true" aria-label={title}
      onClick={e => e.stopPropagation()}>
      <div className="flex items-center justify-between border-b px-5 py-3.5" style={{ borderColor: 'var(--border)' }}>
        <span className="font-bold">{title}</span>
        <button onClick={onClose} aria-label="Close" className="row-hover rounded-lg p-1"><X size={17} /></button>
      </div>
      <div className="p-5">{children}</div>
    </div>
  </div>
);

export const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div><label className="label">{label}</label>{children}</div>
);

export const Ring = ({ percent, color = '#34D399', size = 58 }: { percent: number; color?: string; size?: number }) => {
  const r = (size - 9) / 2, c = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--border)" strokeWidth="6" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={percent > 100 ? '#F87171' : color} strokeWidth="6" fill="none"
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * clamped) / 100}
          style={{ transition: 'stroke-dashoffset .6s ease' }} />
      </svg>
      <span className="amount absolute inset-0 flex items-center justify-center text-[13px]">{Math.round(percent)}%</span>
    </div>
  );
};

export const Progress = ({ percent, color }: { percent: number; color?: string }) => (
  <div className="progress"><div style={{ width: `${Math.min(100, Math.max(0, percent))}%`, ...(color ? { background: color } : {}) }} /></div>
);

export const TagChip = ({ tag }: { tag?: string }) => {
  if (!tag) return null;
  const colors: Record<string, string> = { useful: '#34D399', okay: '#EAB308', waste: '#F87171' };
  return <span className="chip" style={{ color: colors[tag], borderColor: colors[tag] + '55', background: colors[tag] + '14' }}>{tag}</span>;
};

export const chartTooltip = {
  contentStyle: { background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)', fontFamily: 'Inter' },
  labelStyle: { color: 'var(--muted)', fontWeight: 700 },
  itemStyle: { color: 'var(--text)' },
  cursor: { fill: 'rgba(161,161,161,.08)' },
};
