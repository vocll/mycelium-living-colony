/**
 * Shared client formatting helpers ensuring numeric metrics and abstract game
 * vulnerability scores remain consistent without real-world percentage claims.
 */
export const formatCount = (value: number): string => {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(value);
};

export const formatVulnerabilityMetric = (vulnerability: number | null): string => {
  if (vulnerability === null) {
    return '—';
  }
  return `V = ${formatCount(vulnerability)}`;
};

export const formatRankBadge = (rank: number | null): string => {
  if (rank === null) {
    return 'Unranked';
  }
  return `#${formatCount(rank)}`;
};

export const formatSubmittedUtcTime = (epochMs: number): string => {
  if (!Number.isFinite(epochMs)) {
    return '—';
  }
  return new Date(epochMs).toISOString().slice(11, 16) + ' UTC';
};
