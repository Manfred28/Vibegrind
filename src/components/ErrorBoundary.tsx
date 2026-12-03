import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Winghound UI ErrorBoundary:', error, info.componentStack);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-screen bg-[#090E1A] text-[#F4EFE6] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl bg-[#141923] border border-[#D4A048]/45 p-6 space-y-4 shadow-2xl">
            <h1 className="font-display text-xl font-bold text-[#F5B041]">
              Flight Instruments Interrupted
            </h1>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              Winghound encountered an unexpected error. Your saved campaign progress is safe in local storage.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold cursor-pointer"
            >
              Reload Hangar
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
