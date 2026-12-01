'use client';

import React, { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import {
  Settings,
  ShieldCheck,
  Cpu,
  Bot,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { authApi } from '@/lib/api/auth';
import { getAssistantStatus, AssistantStatusResponse } from '@/lib/api/assistant';
import { getEvaluationMetrics } from '@/lib/api/forecasts';

export default function SettingsPage() {
  const [healthStatus, setHealthStatus] = useState<string>('checking');
  const [assistantStatus, setAssistantStatus] = useState<AssistantStatusResponse | null>(null);
  const [mlModelVersion, setMlModelVersion] = useState<string>('checking');
  const [loadingStatus, setLoadingStatus] = useState(true);

  // Change Password Form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const loadSystemStatus = async () => {
    setLoadingStatus(true);
    try {
      const [healthRes, assistRes, evalRes] = await Promise.all([
        apiClient<{ status: string }>('/health/ready').catch(() => ({ status: 'unreachable' })),
        getAssistantStatus().catch(() => null),
        getEvaluationMetrics().catch(() => null),
      ]);
      setHealthStatus(healthRes?.status || 'unknown');
      setAssistantStatus(assistRes);
      setMlModelVersion(evalRes?.modelVersion || 'fallback-heuristic');
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    loadSystemStatus();
  }, []);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }

    setPwSaving(true);
    try {
      const res = await authApi.changePassword({ currentPassword, newPassword });
      setPwSuccess(res.message || 'Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      setPwError(err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader
        title="Store & System Settings"
        description="Inspect live backend, ML service, and AI Assistant connectivity, review read-only environment configuration, and update your Admin password."
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Settings' }]}
        actions={
          <Button variant="outline" size="sm" onClick={loadSystemStatus} disabled={loadingStatus} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${loadingStatus ? 'animate-spin' : ''}`} />
            Refresh Status
          </Button>
        }
      />

      {/* Live Service Connectivity Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border bg-card p-5 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <span>Backend & Database</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-lg font-bold text-foreground capitalize">{healthStatus}</div>
          <p className="text-xs text-muted-foreground">Verified via /v1/health/ready</p>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <span>ML Forecasting Engine</span>
            <Cpu className="h-4 w-4 text-purple-600" />
          </div>
          <div className="text-lg font-bold font-mono text-foreground">{mlModelVersion}</div>
          <p className="text-xs text-muted-foreground">Active demand forecasting model</p>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <span>AI Store Assistant</span>
            <Bot className="h-4 w-4 text-blue-600" />
          </div>
          <div className="text-lg font-bold font-mono text-foreground">
            {assistantStatus?.model || 'deterministic-fallback'}
          </div>
          <p className="text-xs text-muted-foreground">
            {assistantStatus?.configured ? 'OpenAI API configured (Read-Only)' : 'Deterministic fallback mode (Read-Only)'}
          </p>
        </div>
      </div>

      {/* Read-Only System Configuration (Env-Controlled) */}
      <div className="rounded-xl border bg-card p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b pb-3">
          <Settings className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-semibold">System Policy & Environment Defaults (Read-Only)</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="rounded-lg border bg-muted/20 p-3">
            <span className="text-muted-foreground block">Store Currency & Precision</span>
            <span className="font-semibold text-foreground">LKR (NUMERIC(12,2) money, NUMERIC(12,3) kg)</span>
          </div>
          <div className="rounded-lg border bg-muted/20 p-3">
            <span className="text-muted-foreground block">QR Weighing Label Format</span>
            <span className="font-semibold text-foreground">58 × 40 mm thermal • Opaque UUID payload only</span>
          </div>
          <div className="rounded-lg border bg-muted/20 p-3">
            <span className="text-muted-foreground block">Stock Consumption Policy</span>
            <span className="font-semibold text-foreground">FEFO (First-Expired, First-Out) atomic checkout</span>
          </div>
          <div className="rounded-lg border bg-muted/20 p-3">
            <span className="text-muted-foreground block">Authentication & RBAC</span>
            <span className="font-semibold text-foreground">HttpOnly Session Cookie • ADMIN / WEIGHER / CASHIER</span>
          </div>
        </div>
      </div>

      {/* Account Password Update */}
      <form onSubmit={handleChangePassword} className="rounded-xl border bg-card p-5 shadow-xs space-y-4 max-w-xl">
        <div className="flex items-center gap-2 border-b pb-3">
          <KeyRound className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-semibold">Change Your Account Password</h2>
        </div>

        {pwSuccess && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>{pwSuccess}</span>
          </div>
        )}
        {pwError && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertTriangle className="h-4 w-4" />
            <span>{pwError}</span>
          </div>
        )}

        <div className="space-y-3 text-xs">
          <div>
            <label className="font-medium block mb-1">Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2"
            />
          </div>
          <div>
            <label className="font-medium block mb-1">New Password (minimum 12 characters)</label>
            <input
              type="password"
              required
              minLength={12}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2"
            />
          </div>
          <div>
            <label className="font-medium block mb-1">Confirm New Password</label>
            <input
              type="password"
              required
              minLength={12}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2"
            />
          </div>
        </div>

        <Button type="submit" size="sm" disabled={pwSaving} className="bg-emerald-600 hover:bg-emerald-700 text-white">
          {pwSaving ? 'Updating...' : 'Update Password'}
        </Button>
      </form>
    </div>
  );
}
