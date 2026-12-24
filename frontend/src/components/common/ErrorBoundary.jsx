import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    // Log minimal diagnostic message without exposing user/session state
    console.error('UI Render Error:', error?.message || 'Unknown error');
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-900">
          <div className="max-w-sm w-full glass-card p-6 text-center space-y-4">
            <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Something went wrong
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              The screen encountered an unexpected error. Your saved items and account are safe.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
