'use client';

import React from 'react';
import { ShieldCheck, Star } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TrustScoreBadgeProps {
  score: number;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
}

const STAR_FULL = '★';

export function TrustScoreBadge({
  score,
  size = 'md',
  showLabel = true,
  className,
}: TrustScoreBadgeProps) {
  const configs = {
    sm: { iconSize: 12, fontSize: 'text-xs', iconSizeVal: 12 },
    md: { iconSize: 14, fontSize: 'text-sm', iconSizeVal: 14 },
    lg: { iconSize: 16, fontSize: 'text-base', iconSizeVal: 16 },
  };

  const config = configs[size];

  // Determine color based on score
  const getScoreColor = (score: number) => {
    if (score >= 4.5) return 'bg-emerald-100 text-emerald-700';
    if (score >= 4.0) return 'bg-green-100 text-green-700';
    if (score >= 3.5) return 'bg-lime-100 text-lime-700';
    if (score >= 3.0) return 'bg-yellow-100 text-yellow-700';
    if (score >= 2.5) return 'bg-amber-100 text-amber-700';
    if (score >= 2.0) return 'bg-orange-100 text-orange-700';
    return 'bg-red-100 text-red-700';
  };

  const getScoreLabel = (score: number) => {
    if (score >= 4.5) return 'Excellent';
    if (score >= 4.0) return 'Great';
    if (score >= 3.5) return 'Good';
    if (score >= 3.0) return 'Average';
    if (score >= 2.5) return 'Below Average';
    return 'Poor';
  };

  const scoreColor = getScoreColor(score);
  const label = getScoreLabel(score);

  return (
    <div className={cn('inline-flex items-center gap-1.5', className)}>
      <div className="flex items-center gap-1">
        <span
          className={cn(
            'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-mono-data',
            score >= 4.5 ? 'bg-emerald-100 text-emerald-700' :
            score >= 4.0 ? 'bg-green-100 text-green-700' :
            score >= 3.5 ? 'bg-lime-100 text-lime-700' :
            score >= 3.0 ? 'bg-yellow-100 text-yellow-700' :
            score >= 2.5 ? 'bg-amber-100 text-amber-700' :
            score >= 2.0 ? 'bg-orange-100 text-orange-700' :
            'bg-red-100 text-red-700'
          )}
        >
          {score.toFixed(1)}
        </span>
        {showLabel && (
          <span className="text-[10px] font-semibold text-[#4b7a5e] capitalize">
            {getScoreLabel(score)}
          </span>
        )}
      </div>
    </div>
  );
}

function getScoreLabel(score: number): string {
  if (score >= 4.5) return 'Excellent';
  if (score >= 4.0) return 'Great';
  if (score >= 3.5) return 'Good';
  if (score >= 3.0) return 'Average';
  if (score >= 2.5) return 'Below Avg';
  return 'Poor';
}