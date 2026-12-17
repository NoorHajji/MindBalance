import { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader';
import { ApiError, isMockApi } from '../services/api';
import { getModels, featureSets, modelIds } from '../services/modelService';
import { getModelResult } from '../services/resultsService';
import type { FeatureSet, ModelId, ModelVariant, ResultDetail } from '../types/api';

const names: Record<ModelId, string> = {
  naive_bayes: 'Naive Bayes', decision_tree: 'Decision Tree', random_forest: 'Random Forest',
  xgboost: 'XGBoost', svm: 'Support Vector Machine',
};

export default function FeatureImportance() {
  const [model, setModel] = useState<ModelId>('svm');
  const [featureSet, setFeatureSet] = useState<FeatureSet>('reduced');
  const [inventory, setInventory] = useState<ModelVariant[]>([]);
  const [result, setResult] = useState<ResultDetail>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void getModels().then(({ models }) => { if (active) setInventory(models); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load saved models.'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setResult(undefined);
    void getModelResult(model, featureSet).then(({ result: detail }) => {
      if (active) setResult(detail);
    }).catch((reason: unknown) => {
      if (active && !(reason instanceof ApiError && reason.status === 404)) {
        setError(reason instanceof Error ? reason.message : 'Could not load feature importance.');
      }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [model, featureSet]);

  const selected = inventory.find((item) => item.model === model && item.feature_set === featureSet);
  const importance = result?.feature_importance?.filter((item) => Number.isFinite(item.value)) ?? [];
  const scale = Math.max(0, ...importance.map((item) => Math.abs(item.value)));
  const permutationMethod = 'permutation';

  return <main style={{ maxWidth: 1000, margin: '0 auto', padding: '1.5rem' }}>
    <PageHeader title="Feature Importance" description="Inspect importance values from the existing saved model pipelines." />
    {isMockApi && <p role="status">Mock mode does not calculate model feature importance.</p>}
    <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', margin: '1rem 0' }}>
      <label>Model <select value={model} onChange={(event) => setModel(event.target.value as ModelId)}>
        {modelIds.map((id) => <option key={id} value={id}>{names[id]}</option>)}
      </select></label>
      <label>Feature set <select value={featureSet} onChange={(event) => setFeatureSet(event.target.value as FeatureSet)}>
        {featureSets.map((id) => <option key={id} value={id}>{id === 'full' ? 'Full' : 'Reduced'}</option>)}
      </select></label>
      <span>{selected?.available ? 'Saved pipeline available' : 'Saved pipeline unavailable'}</span>
    </div>
    {loading && <p role="status">Loading importance from the saved pipeline…</p>}
    {error && <p role="alert">{error}</p>}
    {!loading && !error && importance.length === 0 && <p>Numerical feature importance is unavailable for this model variant.</p>}
    {!!importance.length && <>
      <p>Method: {importance[0].method === permutationMethod
        ? 'Permutation importance (mean macro-F1 decrease across 20 repeats).'
        : 'Importance values from the saved fitted estimator.'}</p>
      {model === 'svm' && featureSet === 'reduced' && <p>Post-hoc permutation importance, measured as macro-F1 decrease over 20 repeats on the original holdout. That holdout was previously examined during model evaluation; values are descriptive and are not an independent test.</p>}
      <ol>{[...importance].sort((a, b) => b.value - a.value).map(({ feature, value, std }) => <li key={feature} style={{ margin: '0.65rem 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}><span>{feature}</span><span>{value.toFixed(7)}{std == null ? '' : ` ± ${std.toFixed(7)}`}</span></div>
        <div aria-hidden="true" style={{ height: 8, background: '#eee', borderRadius: 5 }}>
          <div style={{ width: `${scale ? Math.abs(value) / scale * 100 : 0}%`, height: '100%', background: '#7655c5', borderRadius: 5 }} />
        </div>
      </li>)}</ol>
    </>}
    <p>All displayed values come from existing estimator attributes or post-hoc predictions using a saved fitted pipeline. No model is trained here.</p>
  </main>;
}
