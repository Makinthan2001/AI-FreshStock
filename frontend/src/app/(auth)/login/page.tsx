'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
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
  Leaf,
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

  useEffect(() => {
    if (!isAuthLoading && isAuthenticated && user) {
      router.replace(getDefaultHomeRouteForRole(user.role));
    }
  }, [isAuthLoading, isAuthenticated, user, router]);

  const onSubmit = async (values: LoginFormValues) => {
    if (isSubmitting) return;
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
    <div className="min-h-screen bg-gradient-to-br from-[#F0FDF4] via-[#F8FAF5] to-white text-[#0F172A] flex items-center justify-center">
      {/* Main Centered Auth Container */}
      <main className="mx-auto flex w-full max-w-5xl items-center justify-center px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left Side: Clean Aligned Branding */}
          <section className="hidden lg:flex lg:col-span-5 flex-col items-start justify-center space-y-5">
            <Link
              href="/"
              aria-label="Back to AI FreshStock home"
              className="group inline-flex items-center gap-3 rounded-xl p-1 -ml-1 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#166534] text-white shadow-sm transition-transform group-hover:scale-105">
                <Leaf className="h-6 w-6" />
              </div>
              <div>
                <span className="text-lg font-extrabold tracking-tight text-[#0F172A] block leading-none">
                  AI FreshStock
                </span>
                <span className="text-xs font-medium text-[#64748B] mt-1 block">
                  Fresh Produce Retail Intelligence
                </span>
              </div>
            </Link>

            <h1 className="text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-4xl leading-tight">
              Welcome Back to{' '}
              <span className="text-[#166534]">AI FreshStock</span>
            </h1>
          </section>

          {/* Right Side: Login Form Card */}
          <section className="w-full lg:col-span-7 flex justify-center lg:justify-end">
            <div className="mx-auto w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl shadow-[#0F172A]/5 sm:p-8 space-y-6">
              {/* Mobile/Tablet Compact Brand Header */}
              <Link
                href="/"
                aria-label="Back to AI FreshStock home"
                className="inline-flex items-center gap-2.5 lg:hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#166534] text-white shadow-xs">
                  <Leaf className="h-5 w-5" />
                </div>
                <span className="text-base font-extrabold tracking-tight text-[#0F172A]">
                  AI FreshStock
                </span>
              </Link>

              <div className="space-y-1.5">
                <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">
                  Welcome Back
                </h2>
                <p className="text-sm text-[#64748B]">
                  Sign in to continue to your dashboard.
                </p>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
                <div className="space-y-1.5">
                  <label
                    htmlFor="username"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#1E293B]"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none" />
                    <input
                      id="username"
                      type="email"
                      autoComplete="email"
                      autoFocus
                      placeholder="name@store.com"
                      {...register('username')}
                      aria-invalid={errors.username ? 'true' : 'false'}
                      aria-describedby={errors.username ? 'username-error' : undefined}
                      className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-sm bg-white text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:outline-none focus:ring-2 ${
                        errors.username
                          ? 'border-red-400 focus:ring-red-200'
                          : 'border-[#E2E8F0] focus:ring-[#DCFCE7] focus:border-[#166534]'
                      }`}
                    />
                  </div>
                  {errors.username && (
                    <p
                      id="username-error"
                      role="alert"
                      className="text-xs text-[#DC2626] mt-1 font-medium"
                    >
                      {errors.username.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="password"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#1E293B]"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none" />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      {...register('password')}
                      aria-invalid={errors.password ? 'true' : 'false'}
                      aria-describedby={errors.password ? 'password-error' : undefined}
                      className={`w-full pl-10 pr-11 py-2.5 rounded-xl border text-sm bg-white text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:outline-none focus:ring-2 ${
                        errors.password
                          ? 'border-red-400 focus:ring-red-200'
                          : 'border-[#E2E8F0] focus:ring-[#DCFCE7] focus:border-[#166534]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#1E293B] p-1 rounded-md focus:outline-none focus:ring-2 focus:ring-[#DCFCE7]"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.password && (
                    <p
                      id="password-error"
                      role="alert"
                      className="text-xs text-[#DC2626] mt-1 font-medium"
                    >
                      {errors.password.message}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-[46px] rounded-xl font-semibold bg-[#166534] hover:bg-[#15803D] text-white flex items-center justify-center gap-2 transition-all shadow-sm hover:shadow"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </Button>

                {serverError && (
                  <div
                    role="alert"
                    className="flex items-start gap-3 p-3.5 rounded-xl bg-red-50 border border-red-200 text-[#DC2626] text-sm font-medium"
                  >
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    <div>{serverError}</div>
                  </div>
                )}
              </form>

              <div className="flex items-center justify-center gap-1.5 border-t border-[#E2E8F0] pt-4 text-center text-xs text-[#64748B]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#166534]" />
                <span>Protected by HttpOnly Session Cookies &amp; Role-Based Access</span>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
