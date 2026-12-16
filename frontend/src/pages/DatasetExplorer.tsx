import { useEffect, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, isMockApi } from '../services/api';
import { getDataset, getDatasetStatistics, uploadDataset } from '../services/datasetService';
import type { Dataset, DatasetStatistics } from '../types/api';
import './DatasetExplorer.css';

const classLabels: Record<string, string> = { '0': 'Low', '1': 'Moderate', '2': 'High' };
// Mirrors the shared preprocessing schema. The dataset API reports raw columns only.
const reducedInputs = new Set([
  'Age', 'Avg_Daily_Usage_Hours', 'Sleep_Hours_Per_Night', 'Gender', 'Academic_Level', 'Most_Used_Platform',
]);
const fullOnlyInputs = new Set([
  'Mental_Health_Score', 'Conflicts_Over_Social_Media', 'Affects_Academic_Performance', 'Relationship_Status',
]);
const columnRole = (column: string) => reducedInputs.has(column) ? 'Full and Reduced'
  : fullOnlyInputs.has(column) ? 'Full only' : column === 'Addicted_Score' ? 'Target source' : 'Dataset only';

const numericKeys = ['count', 'mean', 'median', 'std', 'min', 'max'] as const;
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Unexpected error.';
const hours = (value?: number | null) => value == null ? '—' : value.toFixed(1) + ' hrs';

function Distribution({ counts, empty, labels = {} }: {
  counts?: Record<string, number> | null;
  empty: string;
  labels?: Record<string, string>;
}) {
  const rows = Object.entries(counts ?? {}).sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((sum, [, count]) => sum + count, 0);
  if (!total) return <p className="eda-note">{empty}</p>;

  return <div className="eda-bars">
    {rows.map(([name, count]) => {
      const percent = count / total * 100;
      return <div key={name} className="eda-bar-row">
        <div className="eda-bar-meta">
          <span>{labels[name] ?? name}</span><span>{count.toLocaleString()} ({percent.toFixed(1)}%)</span>
        </div>
        <div className="eda-bar-track" aria-hidden="true">
          <div className="eda-bar-fill" style={{ width: percent + '%' }} />
        </div>
      </div>;
    })}
  </div>;
}

export default function DatasetExplorer() {
  const [datasetId, setDatasetId] = useState<string>();
  const [dataset, setDataset] = useState<Dataset>();
  const [stats, setStats] = useState<DatasetStatistics>();
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [uploadSuccess, setUploadSuccess] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { dataset: selected } = await getDataset(datasetId);
        if (!active) return;
        if (datasetId && datasetId !== selected.dataset_id) {
          throw new Error('Received metadata for a different dataset.');
        }
        setDataset(selected);
        if (selected.row_count === 0) return;
        const summary = await getDatasetStatistics(selected.dataset_id);
        if (!active) return;
        if (summary.dataset_id !== selected.dataset_id) {
          throw new Error('Received statistics for a different dataset.');
        }
        setStats(summary);
      } catch (error) {
        if (active) setLoadError(errorMessage(error));
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [datasetId, attempt]);

  function reload(id: string | undefined) {
    setDataset(undefined);
    setStats(undefined);
    setLoading(true);
    setLoadError('');
    setDatasetId(id);
    setAttempt((previous) => previous + 1);
  }

  async function onUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || isMockApi) return;
    setUploadErrors([]);
    setWarnings([]);
    setUploadSuccess('');
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setUploadErrors(['Select a CSV file.']);
      return;
    }
    setUploading(true);
    try {
      const response = await uploadDataset(file);
      setWarnings(response.warnings);
      setUploadSuccess('CSV uploaded and validated.');
      reload(response.dataset.dataset_id);
    } catch (error) {
      const details = error instanceof ApiError
        ? error.details.map(({ field, message }) => field ? `${field}: ${message}` : message) : [];
      setUploadErrors([errorMessage(error), ...details]);
    } finally {
      setUploading(false);
    }
  }

  const summaryCards = [
    { label: 'Total Student Records', value: dataset?.row_count.toLocaleString() ?? '—', icon: 'users' },
    { label: 'Dataset Columns', value: dataset?.columns.length ?? '—', icon: 'layers' },
    { label: 'Avg. Daily Usage', value: hours(stats?.numeric_summary.Avg_Daily_Usage_Hours?.mean), icon: 'clock' },
    { label: 'Avg. Sleep Duration', value: hours(stats?.numeric_summary.Sleep_Hours_Per_Night?.mean), icon: 'moon' },
  ];
  const numeric = Object.entries(stats?.numeric_summary ?? {});
  const categories = Object.entries(stats?.category_counts ?? {});
  const missing = dataset?.columns.map((column) => stats?.missing_counts[column]) ?? [];
  const missingTotal = missing.length && missing.every((count) => count !== undefined)
    ? missing.reduce<number>((sum, count) => sum + (count ?? 0), 0) : undefined;

  return (
    <div className="eda-wrapper">
      <div className="eda-card">
        {/* Header */}
        <div className="eda-header">
          <div className="eda-header-text">
            <span className="eda-badge">Exploratory Data Analysis</span>
            <h1 className="eda-title">
              Explore Student <span>Dataset</span>
            </h1>
            <p className="eda-subtitle">
              Explore student survey columns, usage patterns, and available dataset statistics.
            </p>
          </div>

          <div className="eda-dataset-pill">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
              <ellipse cx="12" cy="5" rx="9" ry="3" />
              <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
              <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
            </svg>
            {dataset?.display_name ?? 'Dataset'}
          </div>
        </div>


        <div className="eda-dataset-controls">
          {isMockApi ? <span className="eda-note">Development mode · Mock data. CSV upload requires the real backend.</span>
            : <label className="eda-note">Upload CSV
                <input type="file" accept=".csv,text/csv" onChange={onUpload} disabled={uploading || loading} />
              </label>}
          {datasetId && <button type="button" className="eda-filter-btn" disabled={uploading} onClick={() => {
            setWarnings([]);
            setUploadErrors([]);
            setUploadSuccess('');
            reload(undefined);
          }}>Return to original dataset</button>}
          {uploading && <span role="status" className="eda-note">Uploading CSV…</span>}
        </div>
        {uploadErrors.length > 0 && <div role="alert" className="eda-note"><strong>Upload failed</strong>
          {uploadErrors.map((message, i) => <div key={i}>{message}</div>)}
        </div>}
        {uploadSuccess && <p role="status" className="eda-note">{uploadSuccess}</p>}
        {warnings.length > 0 && <div role="status" className="eda-note"><strong>Upload warnings</strong>
          {warnings.map((message, i) => <div key={i}>{message}</div>)}
        </div>}
        {loading && <p role="status" className="eda-note">Loading dataset information…</p>}
        {loadError && <div role="alert" className="eda-dataset-controls eda-note">
          <span>{dataset ? 'Could not load statistics. ' : 'Could not load the dataset. '}{loadError}</span>
          <button type="button" className="eda-filter-btn" disabled={uploading} onClick={() => reload(datasetId)}>Retry</button>
        </div>}
        {dataset?.row_count === 0 && <p role="status" className="eda-note">This dataset contains no records.</p>}

        <div className="eda-kpis">
          {summaryCards.map((stat) => (
            <div key={stat.label} className="eda-kpi-card">
              <div className="eda-kpi-icon">
                {stat.icon === 'users' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                )}
                {stat.icon === 'layers' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <polygon points="12 2 2 7 12 12 22 7 12 2" />
                    <polyline points="2 17 12 22 22 17" />
                    <polyline points="2 12 12 17 22 12" />
                  </svg>
                )}
                {stat.icon === 'clock' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                )}
                {stat.icon === 'moon' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                  </svg>
                )}
              </div>
              <div className="eda-kpi-info">
                <span className="eda-kpi-value">{stat.value}</span>
                <span className="eda-kpi-label">{stat.label}</span>
              </div>
            </div>
          ))}
        </div>


        {dataset && dataset.row_count > 0 && <>
          <div className="eda-mid-grid">
            <div className="eda-panel">
              <h3 className="eda-panel-title">Most Used Platforms
                <span className="eda-panel-sub">Share of categories returned by the API</span>
              </h3>
              <Distribution counts={stats?.category_counts.Most_Used_Platform} empty="Platform distribution is unavailable for this dataset." />
            </div>
            <div className="eda-panel">
              <h3 className="eda-panel-title">Target Class Distribution
                <span className="eda-panel-sub">Share of labeled records</span>
              </h3>
              <Distribution counts={stats?.target_distribution} labels={classLabels} empty="Target class distribution is unavailable for this dataset." />
            </div>
          </div>

          <section className="eda-table-section">
            <div>
              <h3 className="eda-panel-title">Dataset Columns and Missing Values</h3>
              <p className="eda-note">
                {missingTotal === undefined ? 'Total missing values are unavailable.' : 'Total missing values: ' + missingTotal.toLocaleString() + '.'}
                {' '}Model input roles follow the shared Full and Reduced schemas. Country and Student_ID are exploration columns.
              </p>
            </div>
            {dataset.columns.length ? <div className="eda-table-wrap">
              <table className="eda-table">
                <thead><tr><th scope="col">Column</th><th scope="col">Missing values</th><th scope="col">Model input role</th></tr></thead>
                <tbody>{dataset.columns.map((column) => <tr key={column}>
                  <td>{column}</td><td>{stats?.missing_counts[column]?.toLocaleString() ?? 'Unavailable'}</td><td>{columnRole(column)}</td>
                </tr>)}</tbody>
              </table>
            </div> : <p className="eda-note">No column names are available.</p>}
          </section>

          <section className="eda-table-section">
            <h3 className="eda-panel-title">Numeric Summaries</h3>
            {numeric.length ? <div className="eda-table-wrap">
              <table className="eda-table">
                <thead><tr><th scope="col">Column</th>{numericKeys.map((key) => (
                  <th scope="col" key={key}>{key === 'std' ? 'Std. dev.' : key[0].toUpperCase() + key.slice(1)}</th>
                ))}</tr></thead>
                <tbody>{numeric.map(([column, summary]) => <tr key={column}>
                  <td>{column}</td>{numericKeys.map((key) => (
                    <td key={key}>{summary[key]?.toLocaleString(undefined, { maximumFractionDigits: 2 }) ?? '—'}</td>
                  ))}
                </tr>)}</tbody>
              </table>
            </div> : <p className="eda-note">Numeric summaries are unavailable for this dataset.</p>}
          </section>

          <section className="eda-table-section">
            <h3 className="eda-panel-title">Categorical Distributions</h3>
            {categories.length > 0 && <p className="eda-note">Flask returns up to 10 categories per column. Percentages are shares of the displayed counts.</p>}
            {categories.length ? categories.map(([column, counts]) => <details key={column}>
              <summary>{column}</summary>
              <Distribution counts={counts} empty="No category counts are available." />
            </details>) : <p className="eda-note">Categorical distributions are unavailable for this dataset.</p>}
          </section>
        </>}

        {/* Footer */}
        <div className="eda-footer">
          <span className="eda-note">
            {dataset?.source === 'original' ? <Link to="/analysis">Original dataset analysis (static EDA)</Link>
              : dataset?.source === 'upload' ? 'Uploading a dataset does not train a model or create evaluation results.' : null}
          </span>
          {dataset && <Link
            className="eda-cta"
            to={dataset.source === 'upload' ? `/evaluation?dataset_id=${encodeURIComponent(dataset.dataset_id)}` : '/evaluation'}
          >
            View Model Results →
          </Link>}
        </div>
      </div>
    </div>
  );
}