export function cn(...classes: (string | undefined | false | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return 'Never';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatRelative(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days}d ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

export function daysSince(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  return Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000);
}

export function smsTypeLabel(type: string): string {
  const map: Record<string, string> = {
    review_request: 'Review Request',
    review_followup: 'Review Follow-up',
    winback_30: 'Winback (30d)',
    winback_60: 'Winback (60d)',
    winback_90: 'Winback (90d)',
    rebook: 'Rebook',
  };
  return map[type] ?? type;
}

export function agentTypeColor(type: string): string {
  const map: Record<string, string> = {
    review: 'bg-yellow-100 text-yellow-800',
    winback: 'bg-blue-100 text-blue-800',
    rebook: 'bg-green-100 text-green-800',
    reputation: 'bg-purple-100 text-purple-800',
  };
  return map[type] ?? 'bg-gray-100 text-gray-800';
}

export function tierColor(tier: string): string {
  const map: Record<string, string> = {
    free: 'bg-gray-100 text-gray-700',
    starter: 'bg-sky-100 text-sky-700',
    growth: 'bg-violet-100 text-violet-700',
    pro: 'bg-amber-100 text-amber-700',
  };
  return map[tier] ?? 'bg-gray-100 text-gray-700';
}
