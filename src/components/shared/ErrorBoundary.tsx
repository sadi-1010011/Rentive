import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { SUPPORT_CONTACT } from '@/constants';
import {
  isChunkLoadError,
  reloadFreshApp,
  tryAutoReloadForChunkError,
} from '@/lib/chunkRecovery';
import { BrandLoader } from './BrandLoader';

interface ErrorBoundaryState {
  hasError: boolean;
  isChunkError: boolean;
  autoReloading: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      isChunkError: false,
      autoReloading: false,
      message: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const isChunkError = isChunkLoadError(error);
    return {
      hasError: true,
      isChunkError,
      autoReloading: false,
      message: error?.message || 'An unexpected error occurred while rendering this page.',
    };
  }

  override componentDidCatch(error: Error): void {
    if (isChunkLoadError(error) && tryAutoReloadForChunkError()) {
      this.setState({ autoReloading: true });
    }
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.state.autoReloading) {
      return <BrandLoader label="Updating to latest version" />;
    }

    const heading = this.state.isChunkError ? 'Update available' : 'Something went wrong';
    const description = this.state.isChunkError
      ? 'A newer version of Rentive was deployed and this page could not load automatically. Reload to fetch the latest files.'
      : this.state.message;

    return (
      <div className="bg-canvas text-ink flex min-h-screen flex-col items-center justify-center px-4 text-center">
        <div className="bg-surface border-edge w-full max-w-md space-y-5 rounded-3xl border p-8 shadow-lg">
          <div className="bg-danger/10 text-danger mx-auto flex h-12 w-12 items-center justify-center rounded-2xl">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-xl font-bold">{heading}</h1>
            <p className="text-ink-secondary text-xs leading-relaxed break-words">{description}</p>
          </div>
          <button
            type="button"
            onClick={() => reloadFreshApp()}
            className="bg-brand hover:bg-brand-hover text-brand-contrast inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
            Reload App
          </button>
          <p className="text-ink-muted text-[11px]">
            Still stuck? Email{' '}
            <a href={SUPPORT_CONTACT.mailtoUrl} className="text-brand font-semibold hover:underline">
              {SUPPORT_CONTACT.email}
            </a>
          </p>
        </div>
      </div>
    );
  }
}
