import { Component } from 'react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[Seashell] render error', error, info);
    // После деплоя хеши lazy-чанков меняются — у открытого приложения
    // устаревший index.html не находит модуль. Один раз перезагружаем.
    const msg = String(error?.message || error || '');
    if (/dynamically imported|importing a module|loading chunk|chunkload/i.test(msg)) {
      try {
        const last = Number(sessionStorage.getItem('ss-chunk-reload-ts') || 0);
        if (Date.now() - last > 5 * 60 * 1000) {
          sessionStorage.setItem('ss-chunk-reload-ts', String(Date.now()));
          window.location.reload();
        }
      } catch {
        /* ignore */
      }
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div
          className="boot-loader seashell-crt"
          style={{
            flexDirection: 'column',
            padding: 24,
            boxSizing: 'border-box',
            fontFamily: 'system-ui, sans-serif',
            textAlign: 'center',
            lineHeight: 1.5,
            color: 'var(--crt-fg, #e8edf4)',
            background: 'var(--ss-page-bg, #0a0e14)',
            minHeight: '100dvh',
          }}
        >
          <p style={{ margin: '0 0 12px', opacity: 0.9 }}>Не удалось загрузить приложение.</p>
          <p className="ss-footnote" style={{ margin: '0 0 16px', opacity: 0.7 }}>
            Could not load the app. Check your connection and try again.
          </p>
          {this.state.error?.message ? (
            <p
              style={{
                margin: '0 0 16px',
                opacity: 0.45,
                fontSize: 12,
                fontFamily: 'monospace',
                wordBreak: 'break-word',
              }}
            >
              {String(this.state.error.message).slice(0, 200)}
            </p>
          ) : null}
          <button
            type="button"
            style={{
              padding: '10px 18px',
              border: '1px solid rgba(127,127,127,.4)',
              borderRadius: 8,
              background: 'transparent',
              color: 'inherit',
              font: 'inherit',
            }}
            onClick={() => window.location.reload()}
          >
            Reload / Перезагрузить
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
