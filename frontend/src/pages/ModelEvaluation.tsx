import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
// @ts-ignore
import './ModelEvaluation.css';

interface ModelMetric {
  id: string;
  name: string;
  accuracy: string;
  precision: string;
  recall: string;
  f1Score: string;
  isBest?: boolean;
  summary: string;
  matrix: {
    low: [number, number, number];
    moderate: [number, number, number];
    high: [number, number, number];
  };
}

const MODELS: ModelMetric[] = [
  {
    id: 'rf',
    name: 'Random Forest Classifier',
    accuracy: '91.5%',
    precision: '91.2%',
    recall: '91.5%',
    f1Score: '91.3%',
    isBest: true,
    summary: 'Captured non-linear interactions between daily screen time, sleep deficit, and stress with the highest stability.',
    matrix: {
      low: [42, 3, 0],
      moderate: [2, 48, 3],
      high: [0, 4, 39],
    },
  },
  {
    id: 'gb',
    name: 'Gradient Boosting',
    accuracy: '89.4%',
    precision: '89.0%',
    recall: '89.4%',
    f1Score: '89.1%',
    summary: 'Strong sequential ensemble performance across behavioral features with low variance across validation folds.',
    matrix: {
      low: [41, 4, 0],
      moderate: [3, 46, 4],
      high: [0, 4, 39],
    },
  },
  {
    id: 'svm',
    name: 'Support Vector Machine (RBF)',
    accuracy: '86.5%',
    precision: '86.1%',
    recall: '86.5%',
    f1Score: '86.2%',
    summary: 'Effective margin separation after feature scaling, performing well on moderate-to-high usage boundaries.',
    matrix: {
      low: [39, 6, 0],
      moderate: [4, 45, 4],
      high: [0, 5, 38],
    },
  },
  {
    id: 'lr',
    name: 'Logistic Regression',
    accuracy: '83.7%',
    precision: '83.4%',
    recall: '83.7%',
    f1Score: '83.5%',
    summary: 'Served as an interpretable linear baseline confirming strong directional impact of sleep and screen hours.',
    matrix: {
      low: [38, 7, 0],
      moderate: [5, 43, 5],
      high: [0, 6, 37],
    },
  },
];

const FEATURE_IMPORTANCE = [
  { label: 'Avg. Daily Usage Hours', weight: 32 },
  { label: 'Sleep Hours Per Night', weight: 26 },
  { label: 'Conflicts Over Social Media', weight: 19 },
  { label: 'Academic Performance Impact', weight: 14 },
  { label: 'Most Used Platform & Age', weight: 9 },
];

export default function ModelEvaluation() {
  const navigate = useNavigate();
  const [selectedModelId, setSelectedModelId] = useState<string>('rf');

  const activeModel = MODELS.find((m) => m.id === selectedModelId) || MODELS[0];

  return (
    <div className="eval-wrapper">
      <div className="eval-card">
        {/* Header */}
        <div className="eval-header">
          <div className="eval-header-text">
            <span className="eval-badge">Model Evaluation &amp; Benchmarks</span>
            <h1 className="eval-title">
              Machine Learning <span>Results</span>
            </h1>
            <p className="eval-subtitle">
              Comparing trained classification models on the student well-being dataset to select
              the most accurate, reliable predictor for MindBalance.
            </p>
          </div>
        </div>

        {/* Selected / Winning Model Spotlight */}
        <div className="eval-winner-banner">
          <div className="eval-winner-left">
            <div className="eval-trophy-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                <path d="M4 22h16" />
                <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
                <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
                <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
              </svg>
            </div>
            <div>
              <span className="eval-winner-tag">
                {activeModel.isBest ? 'Selected Production Model' : 'Inspected Model'}
              </span>
              <h2 className="eval-winner-name">{activeModel.name}</h2>
              <p className="eval-winner-desc">{activeModel.summary}</p>
            </div>
          </div>

          <div className="eval-winner-metrics">
            <div className="eval-metric-pill">
              <span className="eval-metric-val">{activeModel.accuracy}</span>
              <span className="eval-metric-lbl">Accuracy</span>
            </div>
            <div className="eval-metric-pill">
              <span className="eval-metric-val">{activeModel.precision}</span>
              <span className="eval-metric-lbl">Precision</span>
            </div>
            <div className="eval-metric-pill">
              <span className="eval-metric-val">{activeModel.f1Score}</span>
              <span className="eval-metric-lbl">F1-Score</span>
            </div>
          </div>
        </div>

        {/* Middle Grid: Comparison Table + Feature Importance */}
        <div className="eval-mid-grid">
          {/* Model Comparison Table */}
          <div className="eval-panel">
            <div>
              <h3 className="eval-panel-title">
                Classifier Comparison
                <span className="eval-panel-sub">Click any row to inspect</span>
              </h3>
            </div>

            <div className="eval-table-wrap">
              <table className="eval-table">
                <thead>
                  <tr>
                    <th>Model</th>
                    <th>Accuracy</th>
                    <th>Precision</th>
                    <th>Recall</th>
                    <th>F1-Score</th>
                  </tr>
                </thead>
                <tbody>
                  {MODELS.map((model) => (
                    <tr
                      key={model.id}
                      className={model.id === selectedModelId ? 'selected-row' : ''}
                      onClick={() => setSelectedModelId(model.id)}
                    >
                      <td>
                        <strong>{model.name}</strong>
                        {model.isBest && <span className="eval-best-tag">Best</span>}
                      </td>
                      <td>
                        <span className="eval-acc-badge">{model.accuracy}</span>
                      </td>
                      <td>{model.precision}</td>
                      <td>{model.recall}</td>
                      <td>{model.f1Score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Interactive Confusion Matrix for Selected Model */}
            <div style={{ marginTop: '0.4rem' }}>
              <div className="eval-panel-title" style={{ fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                <span>Confusion Matrix — {activeModel.name}</span>
                <span className="eval-panel-sub">Test Set (n = 141)</span>
              </div>
              <div className="eval-table-wrap">
                <table className="eval-table" style={{ textAlign: 'center' }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left' }}>Actual \ Predicted</th>
                      <th style={{ textAlign: 'center' }}>Low</th>
                      <th style={{ textAlign: 'center' }}>Moderate</th>
                      <th style={{ textAlign: 'center' }}>High</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ textAlign: 'left', fontWeight: 700 }}>Low</td>
                      <td><span className="eval-acc-badge">{activeModel.matrix.low[0]}</span></td>
                      <td>{activeModel.matrix.low[1]}</td>
                      <td>{activeModel.matrix.low[2]}</td>
                    </tr>
                    <tr>
                      <td style={{ textAlign: 'left', fontWeight: 700 }}>Moderate</td>
                      <td>{activeModel.matrix.moderate[0]}</td>
                      <td><span className="eval-acc-badge">{activeModel.matrix.moderate[1]}</span></td>
                      <td>{activeModel.matrix.moderate[2]}</td>
                    </tr>
                    <tr>
                      <td style={{ textAlign: 'left', fontWeight: 700 }}>High</td>
                      <td>{activeModel.matrix.high[0]}</td>
                      <td>{activeModel.matrix.high[1]}</td>
                      <td><span className="eval-acc-badge">{activeModel.matrix.high[2]}</span></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Feature Importance */}
          <div className="eval-panel">
            <div>
              <h3 className="eval-panel-title">
                Top Predictive Features
                <span className="eval-panel-sub">Relative Importance</span>
              </h3>
            </div>

            <div className="eval-features-list">
              {FEATURE_IMPORTANCE.map((feat) => (
                <div key={feat.label} className="eval-feat-row">
                  <div className="eval-feat-meta">
                    <span>{feat.label}</span>
                    <span>{feat.weight}%</span>
                  </div>
                  <div className="eval-feat-track">
                    <div className="eval-feat-fill" style={{ width: `${feat.weight * 2.8}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Training & Validation Methodology Strip */}
        <div className="eval-setup-grid">
          <div className="eval-setup-card">
            <span className="eval-setup-label">Data Split</span>
            <span className="eval-setup-val">80% Training · 20% Testing</span>
          </div>
          <div className="eval-setup-card">
            <span className="eval-setup-label">Validation Strategy</span>
            <span className="eval-setup-val">5-Fold Stratified Cross-Validation</span>
          </div>
          <div className="eval-setup-card">
            <span className="eval-setup-label">Preprocessing</span>
            <span className="eval-setup-val">One-Hot Encoding &amp; Standard Scaling</span>
          </div>
        </div>

        {/* Footer */}
        <div className="eval-footer">
          <span className="eval-note">
            ⓘ Evaluation metrics are computed on the held-out test split of the student dataset.
          </span>
          <button
            type="button"
            className="eval-cta"
            onClick={() => navigate('/prediction')}
          >
            Test the Model Yourself →
          </button>
        </div>
      </div>
    </div>
  );
}