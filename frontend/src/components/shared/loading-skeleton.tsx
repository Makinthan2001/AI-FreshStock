'use client';

import React from 'react';

interface LoadingSkeletonProps {
  type?: 'card' | 'table' | 'page' | 'inline';
  count?: number;
}

export function LoadingSkeleton({ type = 'card', count = 1 }: LoadingSkeletonProps) {
  if (type === 'inline') {
    return <div className="h-4 bg-muted animate-pulse rounded w-24 inline-block" />;
  }

  if (type === 'table') {
    return (
      <div className="w-full space-y-3" role="status" aria-label="Loading table data">
        <div className="h-10 bg-muted/60 rounded-lg animate-pulse" />
        {Array.from({ length: count || 5 }).map((_, i) => (
          <div key={i} className="h-12 bg-muted/30 rounded-lg animate-pulse" />
        ))}
        <span className="sr-only">Loading table data...</span>
      </div>
    );
  }

  if (type === 'page') {
    return (
      <div className="w-full max-w-7xl mx-auto p-6 space-y-6" role="status" aria-label="Loading page">
        <div className="h-8 bg-muted/80 rounded w-1/3 animate-pulse" />
        <div className="h-4 bg-muted/50 rounded w-1/2 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
          <div className="h-32 bg-muted/40 rounded-xl animate-pulse" />
          <div className="h-32 bg-muted/40 rounded-xl animate-pulse" />
          <div className="h-32 bg-muted/40 rounded-xl animate-pulse" />
        </div>
        <div className="h-64 bg-muted/30 rounded-xl animate-pulse mt-6" />
        <span className="sr-only">Loading page content...</span>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" role="status">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="border border-border rounded-xl p-5 space-y-3 bg-card animate-pulse">
          <div className="h-5 bg-muted rounded w-2/3" />
          <div className="h-4 bg-muted/60 rounded w-full" />
          <div className="h-4 bg-muted/40 rounded w-4/5" />
        </div>
      ))}
      <span className="sr-only">Loading cards...</span>
    </div>
  );
}
