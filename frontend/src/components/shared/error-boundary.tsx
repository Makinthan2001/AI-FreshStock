'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '../ui/button';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
}

interface State {
  hasError: boolean;
  errorId: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorId: '',
  };

  public static getDerivedStateFromError(): State {
    // Generate a random client reference ID so stack traces are never leaked to users
    const errorId = `ERR-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
    return { hasError: true, errorId };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Log error internally in console for developers (without exposing raw stack trace on screen)
    if (process.env.NODE_ENV !== 'production') {
      console.error('ErrorBoundary caught an error:', error, errorInfo);
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorId: '' });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-[300px] flex flex-col items-center justify-center p-8 text-center rounded-2xl border border-destructive/20 bg-destructive/5 my-4"
          role="alert"
        >
          <div className="w-12 h-12 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center mb-4">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-semibold text-foreground mb-1">
            {this.props.fallbackTitle || 'Something went wrong'}
          </h2>
          <p className="text-sm text-muted-foreground max-w-md mb-2">
            {this.props.fallbackMessage ||
              'An unexpected application error occurred. Please try again or contact support if the issue persists.'}
          </p>
          <div className="text-xs font-mono text-muted-foreground/70 mb-5">
            Reference: {this.state.errorId}
          </div>
          <Button
            onClick={this.handleReset}
            variant="outline"
            size="sm"
            className="flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            Try again
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
