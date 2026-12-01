'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter } from 'next/navigation';
import {
  Lock,
  Mail,
  AlertCircle,
  Loader2,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../../lib/auth/auth-context';
import { ApiError } from '../../../lib/api/types';
import { getDefaultHomeRouteForRole } from '../../../lib/navigation';
import { Button } from '../../../components/ui/button';

const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { login, user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: '',
      password: '',
    },
  });

  // If already authenticated, redirect to role home
  useEffect(() => {
    if (!isAuthLoading && isAuthenticated && user) {
      router.replace(getDefaultHomeRouteForRole(user.role));
    }
  }, [isAuthLoading, isAuthenticated, user, router]);

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    setIsSubmitting(true);

    try {
      await login(values);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.statusCode === 429) {
          setServerError('Too many attempts. Try again later.');
        } else if (err.statusCode === 401) {
          setServerError('Invalid credentials.');
        } else if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
          Object.entries(err.fieldErrors).forEach(([field, msg]) => {
            if (field === 'username' || field === 'password') {
              setError(field, { message: msg });
            }
          });
        } else {
          setServerError(err.message || 'Invalid credentials.');
        }
      } else {
        setServerError('Unable to connect to the server. Please check your network connection.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 bg-[#FBF2ED] text-[#22262A]">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex w-14 h-14 rounded-2xl bg-[#CDD5C6] border border-[#B7BCBF] items-center justify-center text-3xl shadow-sm mb-2">
            🌱
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#22262A]">
            AI FreshStock
          </h1>
          <p className="text-sm text-[#636D74] font-medium">
            Sign in to access your retail terminal or management portal
          </p>
        </div>

        {/* Login Card */}
        <div className="rounded-2xl border border-[#E8D4C6] bg-white p-6 sm:p-8 shadow-sm space-y-6">
          {/* Server Error Alert */}
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm animate-in fade-in-50 duration-200 font-medium"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
              <div>{serverError}</div>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            {/* Email Input */}
            <div className="space-y-1.5">
              <label
                htmlFor="username"
                className="block text-xs font-bold text-[#22262A] uppercase tracking-wider"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#636D74] pointer-events-none" />
                <input
                  id="username"
                  type="email"
                  autoComplete="email"
                  autoFocus
                  placeholder="Enter your email address"
                  {...register('username')}
                  aria-invalid={errors.username ? 'true' : 'false'}
                  aria-describedby={errors.username ? 'username-error' : undefined}
                  className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-sm bg-[#FBF2ED]/50 transition-colors focus:outline-none focus:ring-2 ${
                    errors.username
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-[#E8D4C6] focus:ring-[#CDD5C6] focus:border-[#B7BCBF]'
                  }`}
                />
              </div>
              {errors.username && (
                <p id="username-error" role="alert" className="text-xs text-rose-600 mt-1 font-semibold">
                  {errors.username.message}
                </p>
              )}
            </div>

            {/* Password Input with Show/Hide Toggle */}
            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="block text-xs font-bold text-[#22262A] uppercase tracking-wider"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#636D74] pointer-events-none" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  {...register('password')}
                  aria-invalid={errors.password ? 'true' : 'false'}
                  aria-describedby={errors.password ? 'password-error' : undefined}
                  className={`w-full pl-10 pr-11 py-2.5 rounded-xl border text-sm bg-[#FBF2ED]/50 transition-colors focus:outline-none focus:ring-2 ${
                    errors.password
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-[#E8D4C6] focus:ring-[#CDD5C6] focus:border-[#B7BCBF]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#636D74] hover:text-[#22262A] p-1 rounded-md focus:outline-none focus:ring-2 focus:ring-[#CDD5C6]"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p id="password-error" role="alert" className="text-xs text-rose-600 mt-1 font-semibold">
                  {errors.password.message}
                </p>
              )}
            </div>

            {/* Login Button */}
            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[46px] rounded-xl font-bold bg-[#2B382D] hover:bg-[#3B4A3D] text-[#FBF2ED] flex items-center justify-center gap-2 mt-2 transition-all shadow-sm"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#FFE2C3]" />
                  Signing in...
                </>
              ) : (
                <>
                  Login
                  <ArrowRight className="w-4 h-4 text-[#FFE2C3]" />
                </>
              )}
            </Button>
          </form>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-center text-xs text-[#636D74]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#2B382D]" />
          <span>Protected by HttpOnly Session Cookies &amp; Role-Based Access Control</span>
        </div>
      </div>
    </div>
  );
}
