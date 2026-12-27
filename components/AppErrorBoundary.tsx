'use client';

import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('Application boundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-white px-6 text-center text-[#0b1d3a]">
          <div className="max-w-md rounded-2xl border border-[#0b1d3a]/10 bg-[#f6f8fc] p-8">
            <h2 className="text-xl font-medium tracking-[-0.02em] m-0">Something went wrong</h2>
            <p className="mt-2 text-sm text-[#1d2f4f]/70">
              Please reload the page to resume your Glint session.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 px-5 py-2.5 rounded-full bg-[#0b1d3a] text-white text-sm font-medium border-0 cursor-pointer"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
