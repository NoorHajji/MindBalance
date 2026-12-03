import { useState } from 'react';
import { BarChart3, Clock3, Moon, Users } from 'lucide-react';
import analysis from '../data/student-analysis.json';
import './DataAnalysis.css';

const metrics = {
  sleep: { label: 'Sleep per night', unit: ' h', max: 24 },
  wellbeing: { label: 'Mental well-being score', unit: '', max: 10 },
  academic: { label: 'Reported impact on academic performance', unit: '%', max: 100 },
  conflicts: { label: 'Social media conflicts', unit: '', max: Math.max(...analysis.scores.map((group) => group.conflicts)) },
};

type Metric = keyof typeof metrics;
type Bar = { label: string; value: number; note?: string };

function BarList({ title, rows, max, unit = '' }: {
  title: string;
  rows: Bar[];
  max?: number;
  unit?: string;
}) {
  const scale = max ?? Math.max(...rows.map(({ value }) => value));

  return (
    <ul className="analysis-bars" aria-label={title}>
      {rows.map(({ label, value, note }) => (
        <li key={label}>
          <span>{label}{note && <small>{note}</small>}</span>
          <span className="analysis-track" aria-hidden="true">
            <span style={{ width: `${scale ? value / scale * 100 : 0}%` }} />
          </span>
          <strong>{Number.isInteger(value) ? value : value.toFixed(1)}{unit}</strong>
        </li>
      ))}
    </ul>
  );
}

export default function DataAnalysis() {
  const [metric, setMetric] = useState<Metric>('sleep');
  const selectedMetric = metrics[metric];

  return (
    <article className="data-analysis">
      <header className="analysis-hero">
        <BarChart3 aria-hidden="true" />
        <div>
          <h1>Data Analysis</h1>
          <p>Explore how students use social media and how their habits relate to sleep, well-being, and academic performance.</p>
        </div>
      </header>

      <dl className="analysis-summary">
        <div><dt><Users aria-hidden="true" />Student records</dt><dd>{analysis.count}</dd></div>
        <div><dt><Clock3 aria-hidden="true" />Average daily usage</dt><dd>{analysis.usageMean.toFixed(1)} h</dd></div>
        <div><dt><Moon aria-hidden="true" />Average nightly sleep</dt><dd>{analysis.sleepMean.toFixed(1)} h</dd></div>
      </dl>

      <div className="analysis-grid">
        <section className="analysis-card">
          <h2>Daily social media usage</h2>
          <p>Students in each one-hour usage range.</p>
          <BarList title="Usage distribution" rows={analysis.usage} />
        </section>
        <section className="analysis-card">
          <h2>Most-used platforms</h2>
          <p>Number of students who reported each platform as their most used.</p>
          <BarList title="Platform counts" rows={analysis.platforms} />
        </section>
        <section className="analysis-card">
          <h2>Addiction score distribution</h2>
          <p>Counts by original dataset score. Classification thresholds are pending.</p>
          <BarList title="Addiction score counts" rows={analysis.scores.map(({ score, count }) => ({ label: String(score), value: count }))} />
        </section>
        <section className="analysis-card">
          <h2>Compare habits by score</h2>
          <label className="analysis-filter">
            Measure
            <select value={metric} onChange={(event) => setMetric(event.target.value as Metric)}>
              {Object.entries(metrics).map(([key, option]) => <option key={key} value={key}>{option.label}</option>)}
            </select>
          </label>
          <BarList title={selectedMetric.label} max={selectedMetric.max} unit={selectedMetric.unit}
            rows={analysis.scores.map((group) => ({
              label: `Score ${group.score}`, value: group[metric],
              note: `${group.count} ${group.count === 1 ? 'student' : 'students'}`,
            }))} />
        </section>
      </div>

      <section className="analysis-card analysis-correlation">
        <h2>Numeric feature correlations</h2>
        <p>Pearson correlations range from −1 to +1. A correlation describes an association and cannot establish cause.</p>
        <div className="analysis-table-wrap" tabIndex={0} role="region" aria-label="Correlation matrix">
          <table aria-label="Pearson correlations among numeric features">
            <thead>
              <tr><td />{analysis.correlationLabels.map((label) => <th key={label} scope="col">{label}</th>)}</tr>
            </thead>
            <tbody>
              {analysis.correlations.map((row, index) => (
                <tr key={analysis.correlationLabels[index]}>
                  <th scope="row">{analysis.correlationLabels[index]}</th>
                  {row.map((value, column) => (
                    <td key={analysis.correlationLabels[column]}
                      style={{ backgroundColor: value < 0
                        ? `rgb(230 129 87 / ${0.08 + Math.abs(value) * 0.44})`
                        : `rgb(126 67 225 / ${0.08 + Math.abs(value) * 0.44})` }}>
                      {value.toFixed(2)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="analysis-source">
        Source: <a href="https://www.kaggle.com/datasets/kainatcodes/students-social-media-addicition-csv">Students Social Media Addiction</a>.
        {' '}These figures describe the published dataset.
      </p>
    </article>
  );
}

