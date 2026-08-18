export function App() {
  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: 'var(--space-xl) var(--space-lg)' }}>
      <img src="/brand/abn-amro-logo.png" alt="ABN AMRO" style={{ height: 40, width: 'auto', marginBottom: 'var(--space-lg)' }} />

      <span className="abn-kicker">Finance &amp; Risk · AI programme</span>
      <h1 style={{ fontSize: 'var(--fs-hero)', marginTop: 'var(--space-xs)' }}>Change process — AI opportunities</h1>
      <hr className="abn-gold-line" />

      <p style={{ marginTop: 'var(--space-md)', maxWidth: 560 }}>
        Four initiative owners walk through their part of the seven-step data change process, judge proposed AI
        opportunities, and fill in a business case.
      </p>

      <div style={{ display: 'flex', gap: 'var(--card-gap)', marginTop: 'var(--space-md)' }}>
        <div className="abn-card abn-card--accent" style={{ flex: 1 }}>
          <span style={{ fontSize: 'var(--fs-heading)', fontWeight: 'var(--fw-bold)', color: 'var(--text-primary)' }}>
            Credit Risk
          </span>
          <p style={{ fontSize: 'var(--fs-body-sm)', marginTop: 'var(--space-2xs)' }}>IRB redevelopment on plan.</p>
        </div>
        <div
          className="abn-card abn-card--highlight"
          style={{ flex: 1, '--card-highlight-color': 'var(--lane-nfr)' } as React.CSSProperties}
        >
          <span style={{ fontSize: 'var(--fs-heading)', fontWeight: 'var(--fw-bold)', color: 'var(--text-primary)' }}>
            NFR Control
          </span>
          <p style={{ fontSize: 'var(--fs-body-sm)', marginTop: 'var(--space-2xs)' }}>Escalated this session.</p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 'var(--space-xs)', marginTop: 'var(--space-md)' }}>
        <span className="abn-pill abn-pill--green">On track</span>
        <span className="abn-pill abn-pill--amber">At risk</span>
        <span className="abn-pill abn-pill--red">Off track</span>
      </div>
    </div>
  )
}
