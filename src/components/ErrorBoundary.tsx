import React from 'react';

interface State {
  failed: boolean;
}

/**
 * Stops one broken screen from turning the whole app white.
 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode; onBack?: () => void; label?: string },
  State
> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('App error:', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          padding: 24,
          background: '#070b12',
          color: '#e2e8f0',
          fontFamily: 'Inter, system-ui, sans-serif',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 16,
            background: 'rgba(34,211,238,0.12)',
            border: '1px solid rgba(34,211,238,0.35)',
            display: 'grid',
            placeItems: 'center',
            fontSize: 22,
          }}
        >
          !
        </div>
        <h1 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>Something went wrong</h1>
        <p style={{ fontSize: 14, color: '#94a3b8', maxWidth: 380, margin: 0 }}>
          {this.props.onBack
            ? `${this.props.label || 'This playground'} stopped working on this device. Your saved notes and history are safe. Go back and try again.`
            : 'Your saved notes and history are safe. Reload the page to continue.'}
        </p>
        {this.props.onBack && (
          <button
            onClick={this.props.onBack}
            style={{
              marginTop: 8,
              padding: '10px 18px',
              borderRadius: 12,
              border: '1px solid rgba(125,211,252,0.4)',
              background: 'linear-gradient(140deg, #0ea5e9, #4f46e5)',
              color: '#fff',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Back to Dashboard
          </button>
        )}
        <button
          onClick={() => window.location.reload()}
          style={{
            marginTop: 8,
            padding: '10px 18px',
            borderRadius: 12,
            border: '1px solid rgba(125,211,252,0.4)',
            background: 'linear-gradient(140deg, #0ea5e9, #4f46e5)',
            color: '#fff',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Reload app
        </button>
      </div>
    );
  }
}
