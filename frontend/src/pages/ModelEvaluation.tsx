import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, isMockApi } from '../services/api';
import { isOriginalDataset } from '../services/datasetService';
import { featureSets, getModels, modelIds } from '../services/modelService';
import { classLabels } from '../services/predictionService';
import { getComparison, getModelResult } from '../services/resultsService';
import type { ComparisonGroup, FeatureSet, ModelId, ModelVariant, ResultDetail } from '../types/api';
import './ModelEvaluation.css';

const names: Record<ModelId, string> = {
  naive_bayes: 'Naive Bayes', decision_tree: 'Decision Tree', random_forest: 'Random Forest',
  xgboost: 'XGBoost', svm: 'Support Vector Machine',
};
const numberPercent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 2 });
const percent = (value: number | null | undefined) => value == null ? 'N/A' : numberPercent.format(value);
const meanSd = (mean: number | null | undefined, sd: number | null | undefined) =>
  mean == null ? 'N/A' : `${percent(mean)}${sd == null ? '' : ` ± ${percent(sd)}`}`;
const colors = ['#5b46b8', '#9b6ed7', '#a0408a'];
const message = (error: unknown) => error instanceof Error ? error.message : 'Request failed.';

function ConfusionMatrixChart({ matrix }: { matrix: number[][] }) {
  const max = Math.max(1, ...matrix.flat());
  return (
    <figure className="eval-matrix-chart" role="img"
      aria-label="Confusion matrix heatmap. Rows are actual classes, columns are predicted classes. Exact counts are also available in the table.">
      <div className="eval-matrix-grid">
        <span className="eval-matrix-predicted">Predicted class</span>
        <span className="eval-matrix-actual">Actual class</span>
        {classLabels.map((label) => <span key={label} className="eval-matrix-label eval-matrix-column">{label}</span>)}
        {matrix.map((row, i) => (
          <div key={classLabels[i]} className="eval-matrix-row">
            <span className="eval-matrix-label">{classLabels[i]}</span>
            {row.map((count, j) => {
              const intensity = count / max;
              return (
                <div key={classLabels[j]} className="eval-matrix-cell"
                  style={{
                    backgroundColor: `rgba(91, 70, 184, ${0.1 + intensity * 0.9})`,
                    color: intensity > 0.53 ? '#ffffff' : '#2c264a',
                  }}
                  title={`${classLabels[i]} actual, ${classLabels[j]} predicted: ${count}`}>
                  {count}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <figcaption className="eval-matrix-legend">
        <span>0</span><span className="eval-matrix-gradient" aria-hidden="true" /><span>{max}</span>
      </figcaption>
    </figure>
  );
}

export default function ModelEvaluation() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const datasetId = params.get('dataset_id') ?? undefined;
  const [view, setView] = useState<FeatureSet>('reduced');
  const [model, setModel] = useState<ModelId>(isMockApi ? 'xgboost' : 'svm');
  const [groups, setGroups] = useState<ComparisonGroup[]>([]);
  const [inventory, setInventory] = useState<ModelVariant[]>();
  const [loadError, setLoadError] = useState('');
  const [inventoryError, setInventoryError] = useState('');
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<ResultDetail>();
  const [detailError, setDetailError] = useState('');
  const [detailLoading, setDetailLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setGroups([]);
    setInventory(undefined);
    setLoadError('');
    setInventoryError('');
    void getComparison(datasetId).then(({ groups }) => {
      if (active) setGroups(groups);
    }).catch((error) => {
      if (active) setLoadError(message(error));
    }).finally(() => {
      if (active) setLoading(false);
    });
    void getModels().then(({ models }) => {
      if (active) setInventory(models);
    }).catch((error) => {
      if (active) setInventoryError(message(error));
    });
    return () => { active = false; };
  }, [datasetId, attempt]);

  const scopedGroups = groups.filter((group) => isOriginalDataset(datasetId) && group.feature_set === view);
  const entries = scopedGroups.flatMap((group) => group.entries);
  const summary = entries.find((entry) => entry.model === model);
  const hasSummary = Boolean(summary);

  useEffect(() => {
    let active = true;
    setDetail(undefined);
    setDetailError('');
    setDetailLoading(false);
    if (!hasSummary || loading || !isOriginalDataset(datasetId)) return;
    setDetailLoading(true);
    void getModelResult(model, view, datasetId).then(({ result }) => {
      if (active) setDetail(result);
    }).catch((error) => {
      if (active && !(error instanceof ApiError && error.status === 404)) setDetailError(message(error));
    }).finally(() => {
      if (active) setDetailLoading(false);
    });
    return () => { active = false; };
  }, [datasetId, model, view, hasSummary, loading, attempt]);

  const result = !loading && isOriginalDataset(datasetId) &&
    detail?.model === model && detail.feature_set === view ? detail : undefined;
  const parameters = result?.best_parameters ?? summary?.best_parameters;
  const selected = inventory?.find((item) => item.model === model && item.feature_set === view);
  const availability = selected ? (selected.available ? 'Available for prediction' : 'Prediction pipeline unavailable') : 'Pipeline availability unverified';
  const order = classLabels.map((_, index) => result?.class_order.indexOf(index as 0 | 1 | 2) ?? -1);
  const matrix = result?.confusion_matrix;
  const matrixReady = matrix && order.every((index) => index >= 0 && matrix[index]?.length === 3 &&
    matrix[index].every((count) => Number.isInteger(count) && count >= 0));
  const roc = result?.roc?.filter((curve) => curve.fpr.length > 1 && curve.fpr.length === curve.tpr.length &&
    [...curve.fpr, ...curve.tpr].every((value) => Number.isFinite(value) && value >= 0 && value <= 1)) ?? [];
  const importance = result?.feature_importance?.filter(({ value }) => Number.isFinite(value)) ?? [];
  const permutation = importance.some((item) => item.method === 'permutation');
  const maxImportance = Math.max(0, ...importance.map(({ value }) => Math.abs(value)));
  const retry = () => setAttempt((previous) => previous + 1);

  return (
    <div className="eval-wrapper">
      <div className="eval-card">
        <div className="eval-header">
          <div className="eval-header-text">
            <span className="eval-badge">Model Evaluation &amp; Benchmarks</span>
            <h1 className="eval-title">Machine Learning <span>Results</span></h1>
            <p className="eval-subtitle">Explore recorded evaluations by classifier and feature set.</p>
            {isMockApi && <p className="eval-note">Development mode · Mock evaluation fixtures</p>}
          </div>
        </div>

        <div className="eval-winner-banner">
          <div>
            <span className="eval-winner-tag">Approved assessment model</span>
            <h2 className="eval-winner-name">SVM · Reduced</h2>
            <p className="eval-winner-desc">The assessment uses six inputs. The Reduced selection avoids relying on potentially target-related variables.</p>
          </div>
        </div>

        {!loading && isOriginalDataset(datasetId) && !isMockApi && featureSets.map((set) => {
          const ranked = groups.filter((group) => group.feature_set === set).flatMap((group) => group.entries)
            .filter((entry) => entry.cv?.macro_f1_mean != null)
            .sort((a, b) => (b.cv?.macro_f1_mean ?? 0) - (a.cv?.macro_f1_mean ?? 0));
          if (!ranked.length) return null;
          const score = percent(ranked[0].cv?.macro_f1_mean);
          const tied = ranked.filter((entry) => percent(entry.cv?.macro_f1_mean) === score);
          return <p key={set} className="eval-note">
            {set === 'full' ? 'Full' : 'Reduced'} CV leader{tied.length > 1 ? 's at displayed precision' : ''} · {tied.map(({ model }) => names[model]).join(', ')} ({score})
          </p>;
        })}

        <div className="eval-controls">
          <label>Model <select value={model} onChange={(event) => setModel(event.target.value as ModelId)}>
            {modelIds.map((id) => <option key={id} value={id}>{names[id]}</option>)}
          </select></label>
          <label>Feature set <select value={view} onChange={(event) => setView(event.target.value as FeatureSet)}>
            {featureSets.map((id) => <option key={id} value={id}>{id === 'full' ? 'Full' : 'Reduced'}</option>)}
          </select></label>
          <span className="eval-note">{isOriginalDataset(datasetId) ? 'Dataset: original training dataset' : `Dataset: ${datasetId}`}</span>
          {!isOriginalDataset(datasetId) && <button type="button" className="eval-row-button" onClick={() => {
            const next = new URLSearchParams(params);
            next.delete('dataset_id');
            setParams(next);
          }}>View original dataset results</button>}
        </div>

        {loading && <p role="status" className="eval-note">Loading evaluations…</p>}
        {(loadError || inventoryError) && <div role="alert" className="eval-controls">
          {loadError && <span>Could not load evaluations. {loadError}</span>}
          {inventoryError && <span>Could not load model inventory. {inventoryError}</span>}
          <button type="button" className="eval-row-button" onClick={retry}>Retry</button>
        </div>}
        {!loading && !loadError && entries.length === 0 && <p role="status" className="eval-note">No saved evaluations are available for this dataset and feature set.</p>}

        {!loading && !loadError && entries.length > 0 && <>
          {scopedGroups.map((group, index) => <section className="eval-panel" key={group.split_id ?? index}>
            <h3 className="eval-panel-title">Classifier Comparison · {view === 'full' ? 'Full' : 'Reduced'}</h3>
            <p className="eval-note">Sorted by mean cross-validation macro F1. {group.split_id ? `Split: ${group.split_id}.` : 'The API does not expose a split identifier for these archived results.'} The table has no overall winner.</p>
            <p className="eval-note">CV standard deviations use population SD (ddof=0); holdout columns show saved final test metrics. Fold-derived CV summaries use all five saved optimized folds.</p>
            <div className="eval-table-wrap">
              <table className="eval-table">
                <thead><tr><th scope="col">Model</th><th scope="col">CV Accuracy (mean ± SD)</th><th scope="col">CV Macro F1 (mean ± SD)</th>
                  <th scope="col">Holdout Accuracy</th><th scope="col">Holdout Precision</th><th scope="col">Holdout Recall</th>
                  <th scope="col">Holdout Macro F1</th><th scope="col">Holdout ROC-AUC</th><th scope="col">CV provenance</th><th scope="col">Pipeline</th></tr></thead>
                <tbody>{[...group.entries].sort((a, b) => (b.cv?.macro_f1_mean ?? -1) - (a.cv?.macro_f1_mean ?? -1)).map((entry) => (
                  <tr key={entry.model} className={entry.model === model ? 'selected-row' : ''}>
                    <td><button type="button" className="eval-row-button" onClick={() => setModel(entry.model)}>{names[entry.model]}</button></td>
                    <td>{meanSd(entry.cv?.accuracy_mean, entry.cv?.accuracy_std)}</td>
                    <td>{meanSd(entry.cv?.macro_f1_mean, entry.cv?.macro_f1_std)}</td>
                    <td>{percent(entry.test?.accuracy)}</td>
                    <td>{percent(entry.test?.macro_precision)}</td>
                    <td>{percent(entry.test?.macro_recall)}</td>
                    <td>{percent(entry.test?.macro_f1)}</td>
                    <td>{percent(entry.test?.macro_ovr_auc)}</td>
                    <td>{entry.derived_cv_fields?.length ? 'Includes fold-derived summaries' : 'Saved evaluation metrics'}</td>
                    <td>{inventory?.find((item) => item.model === entry.model && item.feature_set === view)?.available === true
                      ? 'Available' : inventory ? 'Unavailable' : 'Unverified'}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <div className="eval-features-list" aria-label="Cross-validation macro F1 comparison chart">
              {[...group.entries].sort((a, b) => (b.cv?.macro_f1_mean ?? -1) - (a.cv?.macro_f1_mean ?? -1)).map((entry) => (
                <div key={entry.model} className="eval-feat-row">
                  <div className="eval-feat-meta"><span>{names[entry.model]}</span><span>{percent(entry.cv?.macro_f1_mean)}</span></div>
                  {entry.cv?.macro_f1_mean != null && <div className="eval-feat-track" aria-hidden="true">
                    <div className="eval-feat-fill" style={{ width: `${entry.cv.macro_f1_mean * 100}%` }} />
                  </div>}
                </div>
              ))}
            </div>
          </section>)}

          <p className="eval-note"><strong>{names[model]}</strong> · {availability}</p>
          {!summary && <p className="eval-note">No saved evaluation is available for this model variant.</p>}
          {detailLoading && <p role="status" className="eval-note">Loading evaluation detail…</p>}
          {detailError && <div role="alert" className="eval-controls">Could not load evaluation detail. {detailError}
            <button type="button" className="eval-row-button" onClick={retry}>Retry</button>
          </div>}

          <div className="eval-mid-grid">
            <section className="eval-panel">
              <h3 className="eval-panel-title">Five-Fold Cross-Validation</h3>
              <div className="eval-table-wrap"><table className="eval-table">
                <thead><tr><th scope="col">Metric</th><th scope="col">Initial</th><th scope="col">Tuned</th></tr></thead>
                <tbody>{([
                  ['Mean Accuracy', 'accuracy_mean'], ['Accuracy SD', 'accuracy_std'],
                  ['Mean Macro F1', 'macro_f1_mean'], ['Macro F1 SD', 'macro_f1_std'],
                ] as const).map(([label, key]) => <tr key={key}><td>{label}</td>
                  <td>{percent(result?.initial_cv?.[key] ?? summary?.initial_cv?.[key])}</td><td>{percent(result?.cv?.[key] ?? summary?.cv?.[key])}</td>
                </tr>)}</tbody>
              </table></div>
              <div><h4 className="eval-panel-title">Best Hyperparameters</h4>
                {parameters && Object.keys(parameters).length ? (
                  <details><summary>View saved parameters</summary><pre className="eval-parameters">{JSON.stringify(parameters, null, 2)}</pre></details>
                ) : <p className="eval-note">N/A</p>}
              </div>
            </section>
            <section className="eval-panel">
              <h3 className="eval-panel-title">Final Test Results</h3>
              <div className="eval-table-wrap"><table className="eval-table">
                <thead><tr><th scope="col">Metric</th><th scope="col">Holdout</th></tr></thead>
                <tbody>{([
                  ['Accuracy', 'accuracy'], ['Macro Precision', 'macro_precision'], ['Macro Recall', 'macro_recall'],
                  ['Macro F1', 'macro_f1'], ['Multiclass ROC-AUC (OvR)', 'macro_ovr_auc'],
                ] as const).map(([label, key]) => <tr key={key}><td>{label}</td><td>{percent(result?.test?.[key] ?? summary?.test?.[key])}</td></tr>)}</tbody>
              </table></div>
            </section>
            <section className="eval-panel eval-confusion-panel">
              <h3 className="eval-panel-title">Confusion Matrix</h3>
              {matrixReady ? <>
                <ConfusionMatrixChart matrix={order.map((row) => order.map((col) => matrix[row][col]))} />
                <div className="eval-table-wrap"><table className="eval-table">
                <thead><tr><th scope="col">Actual / Predicted</th>{classLabels.map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
                <tbody>{order.map((row, i) => <tr key={row}><th scope="row">{classLabels[i]}</th>
                  {order.map((col) => <td key={col}>{row === col ? <span className="eval-acc-badge">{matrix[row][col]}</span> : matrix[row][col]}</td>)}
                </tr>)}</tbody>
              </table></div>
              </> : <p className="eval-note">No confusion matrix is available.</p>}
            </section>
            <section className="eval-panel eval-roc-panel">
              <h3 className="eval-panel-title">Multiclass ROC Curves</h3>
              {roc.length ? <>
                <svg viewBox="0 0 290 235" className="eval-roc" role="img" aria-label="One-vs-rest ROC curves">
                  <path d="M40 10V195H265" fill="none" stroke="currentColor" />
                  <path d="M40 195L265 10" fill="none" stroke="#9a91b2" strokeDasharray="4 4" />
                  {roc.map((curve) => <polyline key={curve.class_id} fill="none" stroke={colors[curve.class_id]} strokeWidth="2"
                    points={curve.fpr.map((x, i) => `${40 + 225 * x},${195 - 185 * curve.tpr[i]}`).join(' ')} />)}
                  <text x="32" y="210" fontSize="10">0</text><text x="265" y="210" fontSize="10">1</text>
                  <text x="25" y="16" fontSize="10">1</text>
                  <text x="150" y="227" textAnchor="middle" fontSize="11">False positive rate</text>
                  <text x="12" y="104" textAnchor="middle" fontSize="11" transform="rotate(-90 12 104)">True positive rate</text>
                </svg>
                <ul className="eval-note">{[...roc].sort((a, b) => a.class_id - b.class_id).map((curve) => (
                  <li key={curve.class_id} style={{ color: colors[curve.class_id] }}>{classLabels[curve.class_id]} · AUC {percent(curve.auc)}</li>
                ))}</ul>
              </> : <p className="eval-note">No ROC curve points are available.</p>}
            </section>
          </div>

          <section className="eval-panel">
            <h3 className="eval-panel-title">{permutation ? 'Permutation Importance' : 'Feature Importance'}</h3>
            {permutation && <p className="eval-note">Mean change in macro F1 after shuffling each original input, with standard deviation across 20 repeats on the shared holdout. That holdout was previously examined, so this is a post-hoc explanation, not an independent test. These are model-level associations. Negative values indicate that shuffling improved the score.</p>}
            {importance.length ? <div className="eval-features-list">
              {importance.map((item) => <div key={item.feature} className="eval-feat-row">
                <div className="eval-feat-meta"><span>{item.feature}</span><span>{item.value.toLocaleString(undefined, { maximumFractionDigits: 5 })}{item.std != null && ` ± ${item.std.toFixed(5)}`}</span></div>
                <div className="eval-feat-track" aria-hidden="true"><div className="eval-feat-fill"
                  style={{ width: maxImportance ? `${Math.abs(item.value) / maxImportance * 100}%` : '0%' }} /></div>
              </div>)}
            </div> : <p className="eval-note">Feature importance is unavailable for this model and feature set.</p>}
          </section>
        </>}

        <div className="eval-footer">
          <span className="eval-note">Evaluation uses saved artifacts. Training is unavailable from the web API.</span>
          <button type="button" className="eval-cta" onClick={() => navigate('/prediction')}>Start Assessment →</button>
        </div>
      </div>
    </div>
  );
}
