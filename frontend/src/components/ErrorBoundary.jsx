import React, { Component } from 'react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FFFBF2] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border-2 border-amber-300 rounded-2xl p-6 shadow-sm text-center">
            <h2 className="font-display text-xl font-semibold text-red-950 mb-2">
              Something went wrong
            </h2>
            <p className="text-sm text-stone-700 mb-5 break-words">
              {this.state.errorMessage.startsWith('{')
                ? 'A database or connection issue occurred. Please refresh or sign in again.'
                : this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-5 py-2.5 bg-red-800 text-amber-50 text-sm font-semibold rounded-xl hover:bg-red-900 transition-colors min-h-[44px]"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
