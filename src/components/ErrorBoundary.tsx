import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('KasiBooks ErrorBoundary caught an error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let parsedFirestoreInfo: Record<string, unknown> | null = null;
      try {
        parsedFirestoreInfo = JSON.parse(this.state.errorMessage);
      } catch {
        parsedFirestoreInfo = null;
      }

      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-3 text-red-700 mb-3">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-lg font-bold">Security or Connection Notice</h2>
            </div>
            <p className="text-sm text-slate-600 mb-4">
              KasiBooks intercepted a data access error to protect your business records.
            </p>
            {parsedFirestoreInfo ? (
              <pre className="text-xs font-mono bg-slate-900 text-slate-100 p-4 rounded-xl overflow-x-auto mb-4">
                {JSON.stringify(parsedFirestoreInfo, null, 2)}
              </pre>
            ) : (
              <p className="text-xs font-mono bg-slate-100 text-slate-800 p-3 rounded-xl mb-4">
                {this.state.errorMessage}
              </p>
            )}
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.reload();
              }}
              className="min-h-[44px] px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-800 transition-colors inline-flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              Reload KasiBooks
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
