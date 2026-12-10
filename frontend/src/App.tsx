import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import type { Recording, RecordingStats, RequestDetails, ResponseDetails } from './types';

interface DashboardData {
  stats: RecordingStats;
  recordings: Recording[];
}

const examplePayload = JSON.stringify({
  workflowId: 'demo-flow',
  method: 'GET',
  url: 'https://api.example.test/v1/products',
  statusCode: 200,
  durationMs: 48,
  request: { headers: { accept: 'application/json' } },
  response: { headers: { 'content-type': 'application/json' }, body: '{"items":[]}' },
});

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unexpected error';
}

function formatDuration(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

function formatBody(body?: string | null): string {
  if (!body) return 'No body captured';
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
}

function statusClass(statusCode: number): string {
  const group = Math.floor(statusCode / 100);
  return group >= 2 && group <= 5 ? `status-${group}xx` : 'status-unknown';
}

function MethodBadge({ method }: { method: string }) {
  return <span className={`method method-${method.toLowerCase()}`}>{method}</span>;
}

function StatsPanel({ stats }: { stats: RecordingStats }) {
  const cards = [
    { label: 'Recordings', value: stats.totalRecordings.toLocaleString(), hint: 'captured interactions' },
    { label: 'Workflows', value: stats.workflowCount.toLocaleString(), hint: 'distinct groups' },
    { label: 'Success rate', value: `${Math.round(stats.successRate * 100)}%`, hint: '2xx responses' },
    { label: 'Avg duration', value: formatDuration(stats.averageDurationMs), hint: 'per interaction' },
  ];

  return (
    <section className="stats-grid" aria-label="Recording statistics">
      {cards.map((card) => (
        <div className="stat-card" key={card.label}>
          <span className="stat-label">{card.label}</span>
          <strong className="stat-value">{card.value}</strong>
          <span className="stat-hint">{card.hint}</span>
        </div>
      ))}
      <div className="stats-meta">
        Last recording:{' '}
        <span className="mono">
          {stats.lastRecordingAt ? formatTime(stats.lastRecordingAt) : 'none yet'}
        </span>
      </div>
    </section>
  );
}

function RecordingsTable({
  recordings,
  onSelect,
}: {
  recordings: Recording[];
  onSelect: (id: string) => void;
}) {
  return (
    <section className="card table-card">
      <div className="card-heading">
        <div>
          <h2>Interactions</h2>
          <p>Most recent first — select a row to inspect the full exchange.</p>
        </div>
        <span className="count-badge">{recordings.length} total</span>
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Method</th>
              <th>URL</th>
              <th>Status</th>
              <th>Duration</th>
              <th>Recorded</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {recordings.map((recording) => (
              <tr
                key={recording.id}
                className="clickable-row"
                onClick={() => onSelect(recording.id)}
              >
                <td><MethodBadge method={recording.method} /></td>
                <td>
                  <div className="url-cell" title={recording.url}>{recording.url}</div>
                  <div className="sub-cell">{recording.workflowId}</div>
                </td>
                <td><span className={`status ${statusClass(recording.statusCode)}`}>{recording.statusCode}</span></td>
                <td className="mono nowrap">{formatDuration(recording.durationMs)}</td>
                <td className="muted nowrap">{formatTime(recording.timestamp)}</td>
                <td>
                  <button
                    type="button"
                    className="text-button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelect(recording.id);
                    }}
                  >
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function DetailSection({
  title,
  details,
}: {
  title: string;
  details: RequestDetails | ResponseDetails;
}) {
  const query = 'query' in details ? details.query : undefined;
  const headers = Object.entries(details.headers);

  return (
    <section className="card detail-section">
      <h3>{title}</h3>
      <h4>Headers</h4>
      {headers.length ? (
        <dl className="kv-list">
          {headers.map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd className="mono">{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="muted">No headers captured</p>
      )}

      {query && Object.keys(query).length > 0 && (
        <>
          <h4>Query parameters</h4>
          <dl className="kv-list">
            {Object.entries(query).map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd className="mono">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      <h4>Body</h4>
      <pre className="body-block">{formatBody(details.body)}</pre>
    </section>
  );
}

function RecordingDetail({ recording, onBack }: { recording: Recording; onBack: () => void }) {
  return (
    <section className="detail-view">
      <div className="detail-toolbar">
        <button type="button" className="secondary-button" onClick={onBack}>
          ← Back to recordings
        </button>
        <span className="mono detail-id">{recording.id}</span>
      </div>

      <div className="card detail-summary">
        <div className="summary-primary">
          <MethodBadge method={recording.method} />
          <span className="detail-url" title={recording.url}>{recording.url}</span>
        </div>
        <div className="summary-facts">
          <div><span className="stat-label">Status</span><span className={`status ${statusClass(recording.statusCode)}`}>{recording.statusCode}</span></div>
          <div><span className="stat-label">Duration</span><span className="mono">{formatDuration(recording.durationMs)}</span></div>
          <div><span className="stat-label">Workflow</span><span className="mono">{recording.workflowId}</span></div>
          <div><span className="stat-label">Recorded</span><span className="mono">{formatTime(recording.timestamp)}</span></div>
        </div>
      </div>

      <div className="detail-grid">
        <DetailSection title="Request" details={recording.request} />
        <DetailSection title="Response" details={recording.response} />
      </div>
    </section>
  );
}

function StateCard({
  title,
  message,
  onRetry,
  actionLabel = 'Try again',
  snippet,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
  actionLabel?: string;
  snippet?: string;
}) {
  return (
    <section className="card state-card">
      <h2>{title}</h2>
      <p>{message}</p>
      {snippet && <pre className="body-block">{snippet}</pre>}
      {onRetry && (
        <button type="button" className="primary-button" onClick={onRetry}>
          {actionLabel}
        </button>
      )}
    </section>
  );
}

export default function App() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(
    () => new URLSearchParams(window.location.search).get('recording'),
  );
  const [detail, setDetail] = useState<Recording | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [stats, list] = await Promise.all([api.getStats(), api.listRecordings()]);
      setData({ stats, recordings: list.recordings });
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onPopState = () => {
      setSelectedId(new URLSearchParams(window.location.search).get('recording'));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      setDetailError(null);
      return;
    }

    let cancelled = false;
    setDetailLoading(true);
    setDetailError(null);
    api
      .getRecording(selectedId)
      .then((recording) => {
        if (!cancelled) setDetail(recording);
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setDetail(null);
          setDetailError(errorMessage(cause));
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  function updateUrl(id: string | null) {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('recording', id);
    else url.searchParams.delete('recording');
    window.history.pushState({}, '', url);
  }

  function select(id: string) {
    setSelectedId(id);
    updateUrl(id);
  }

  function goBack() {
    setSelectedId(null);
    updateUrl(null);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="logo">AH</span>
          <div>
            <h1>APIHARBOR</h1>
            <p>Local API workflow recorder</p>
          </div>
        </div>
        <div className="topbar-actions">
          <span className="env-badge"><span className="dot" /> Local</span>
          <button type="button" className="secondary-button" onClick={() => void load()} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </header>

      <main className="page">
        {error ? (
          <StateCard title="Could not load recordings" message={error} onRetry={() => void load()} />
        ) : loading || !data ? (
          <section className="card state-card">
            <div className="spinner" aria-hidden="true" />
            <h2>Loading dashboard…</h2>
            <p>Reading recordings from the local backend.</p>
          </section>
        ) : (
          <>
            <StatsPanel stats={data.stats} />
            {selectedId ? (
              detailLoading ? (
                <section className="card state-card">
                  <div className="spinner" aria-hidden="true" />
                  <h2>Loading recording…</h2>
                </section>
              ) : detailError ? (
                <StateCard
                  title="Recording unavailable"
                  message={detailError}
                  onRetry={goBack}
                  actionLabel="Back to recordings"
                />
              ) : detail ? (
                <RecordingDetail recording={detail} onBack={goBack} />
              ) : null
            ) : data.recordings.length === 0 ? (
              <StateCard
                title="No recordings yet"
                message="Send a synthetic interaction to the API to see it here."
                snippet={`curl -X POST http://127.0.0.1:3001/api/recordings \\\n  -H 'Content-Type: application/json' \\\n  -d '${examplePayload}'`}
              />
            ) : (
              <RecordingsTable recordings={data.recordings} onSelect={select} />
            )}
          </>
        )}
      </main>

      <footer className="footer">
        APIHARBOR milestone 1 · local JSONL storage · synthetic example data only
      </footer>
    </div>
  );
}
