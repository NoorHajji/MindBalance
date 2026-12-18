import { useEffect, useState } from 'react';
import { Activity, BarChart3, Briefcase, Clock, GraduationCap, Lightbulb, Moon, Target } from 'lucide-react';
import { getDataset, getDatasetStatistics, originalDatasetId } from '../services/datasetService';
import { classLabels } from '../services/predictionService';
import { getModelResult } from '../services/resultsService';
import type { Dataset, DatasetStatistics, PredictionResponse, ResultDetail } from '../types/api';

export const disclaimer = 'This educational result is a machine learning estimate and does not provide a medical or psychological diagnosis.';
export const formatProbability = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 2 });
const formatHours = new Intl.NumberFormat('en', { maximumFractionDigits: 3 });
const decimal = new Intl.NumberFormat('en', { maximumFractionDigits: 5 });

export const categoryCopy = {
  Low: 'Your reported habits are associated with the lower category in this model. Keep building on the routines that help you balance time online and offline.',
  Moderate: 'Some of the habits you reported may be worth a closer look. Try one small change that fits your routine and see how it feels.',
  High: 'Your reported habits are associated with the higher category in this model. Gradual changes, one habit at a time, can support a more balanced routine.',
};

const featureNames = {
  Avg_Daily_Usage_Hours: 'Daily social media usage',
  Sleep_Hours_Per_Night: 'Nightly sleep duration',
  Most_Used_Platform: 'Most used platform',
  Academic_Level: 'Academic level',
  Age: 'Age',
  Gender: 'Gender',
};

function submitted(result: PredictionResponse, name: string) {
  return result.inputs?.find(({ label }) => label.toLowerCase() === name.toLowerCase())?.value;
}

export function formatSubmittedInputs(result: PredictionResponse) {
  return [
    { label: 'Age', value: submitted(result, 'Age') },
    { label: 'Gender', value: submitted(result, 'Gender') },
    { label: 'Academic level', value: submitted(result, 'Academic level') },
    { label: 'Daily social media usage', value: submitted(result, 'Average daily usage') },
    { label: 'Nightly sleep duration', value: submitted(result, 'Sleep hours') },
    { label: 'Most used platform', value: submitted(result, 'Most used platform') },
  ];
}

function submittedHours(result: PredictionResponse, name: string) {
  const value = submitted(result, name);
  const match = value?.trim().match(/^(\d+(?:\.\d+)?)(?:\s+hours?)?$/i);
  return match ? Number(match[1]) : null;
}

export function getAdvice(result: PredictionResponse) {
  const usage = submittedHours(result, 'Average daily usage');
  const sleep = submittedHours(result, 'Sleep hours');
  const platform = submitted(result, 'Most used platform');
  const experiment = result.label !== 'Low' || (usage !== null && usage >= 4);
  return [
    experiment
      ? { goal: 'Swap one scroll break for a screen-free activity', why: 'Start with a short window that fits your day, such as a walk or a break between classes.' }
      : { goal: 'Protect a break that already works for you', why: 'Choose a regular moment to step away from your phone and make time for something offline.' },
    { goal: 'Set a phone-free wind-down before bed',
      why: sleep !== null && sleep < 7 ? 'If evening scrolling gets in the way of rest, start with a short phone-free window and keep your bedtime consistent.'
        : 'Try putting your phone out of reach before bed to keep a consistent evening routine.' },
    { goal: platform ? `Mute one nonessential alert on ${platform}` : 'Mute one nonessential social media alert',
      why: 'Keep the alerts you need and choose when to check the rest.' },
    { goal: 'Review your habits after one week', why: 'Notice which changes felt manageable and keep the one that helped your routine most.' },
  ];
}

export const unavailableProbabilities = 'Prediction probabilities are unavailable for this model.';

export function ProbabilityCards({ result }: { result: PredictionResponse }) {
  const probabilities = result.probabilities;
  if (!probabilities?.length) return <p className="wb-muted">{unavailableProbabilities}</p>;
  return (
    <ul className="wb-probabilities">
      {classLabels.map((label, index) => {
        const probability = probabilities.find(({ class_id }) => class_id === index)?.probability;
        return <li key={label} className="wb-probability" data-level={label.toLowerCase()} data-selected={result.class_id === index}>
          <div className="wb-probability-top"><strong>{label}</strong><span>{probability == null ? 'Unavailable' : formatProbability.format(probability)}</span></div>
          <div className="wb-track" aria-hidden="true">{probability != null && <span style={{ width: `${probability * 100}%` }} />}</div>
          {result.class_id === index && <span className="wb-selected">Predicted category</span>}
        </li>;
      })}
    </ul>
  );
}

function Comparison({ name, value, mean }: { name: string; value: number | null; mean?: number | null }) {
  if (value === null || mean == null || !Number.isFinite(mean)) return (
    <div className="wb-subcard"><h3>{name}</h3><p className="wb-muted">Comparison unavailable.</p></div>
  );
  const difference = Math.round((value - mean) * 1000) / 1000;
  const max = Math.max(value, mean, 1);
  return <div className="wb-subcard">
    <h3>{name}</h3>
    {[['Your value', value], ['Dataset average', mean]].map(([label, hours]) => (
      <div className="wb-comparison-row" key={label}>
        <div><span>{label}</span><strong>{formatHours.format(Number(hours))} h</strong></div>
        <div className="wb-track" aria-hidden="true"><span style={{ width: `${Number(hours) / max * 100}%` }} /></div>
      </div>
    ))}
    <p className="wb-muted">{difference === 0 ? 'Equal to the dataset average.'
      : `${formatHours.format(Math.abs(difference))} h ${difference > 0 ? 'above' : 'below'} the dataset average.`}</p>
  </div>;
}

type Resource<T> = { value?: T; status: 'loading' | 'ready' | 'unavailable' };

export default function PredictionAnalysis({ result }: { result: PredictionResponse }) {
  const [stats, setStats] = useState<Resource<DatasetStatistics>>({ status: 'loading' });
  const [dataset, setDataset] = useState<Dataset>();
  const [evaluation, setEvaluation] = useState<Resource<ResultDetail>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const isApproved = result.model === 'svm' && result.feature_set === 'reduced' && !result.is_mock;

  useEffect(() => {
    let active = true;
    void getDataset(originalDatasetId).then(({ dataset }) => {
      if (active && dataset.dataset_id === originalDatasetId) setDataset(dataset);
    }).catch(() => undefined);
    void getDatasetStatistics(originalDatasetId).then((value) => {
      if (value.dataset_id !== originalDatasetId) throw new Error('Unexpected dataset');
      if (active) setStats({ status: 'ready', value });
    }).catch(() => { if (active) setStats({ status: 'unavailable' }); });
    if (isApproved) {
      void getModelResult('svm', 'reduced', originalDatasetId).then(({ result }) => {
        if (active) setEvaluation({ status: 'ready', value: result });
      }).catch(() => { if (active) setEvaluation({ status: 'unavailable' }); });
    }
    return () => { active = false; };
  }, [attempt, isApproved]);

  const habits = [
    { name: 'Daily social media usage', source: 'Average daily usage', icon: Clock, note: 'Typical time you reported spending on social media each day.' },
    { name: 'Nightly sleep duration', source: 'Sleep hours', icon: Moon, note: 'Typical hours of sleep you reported per night.' },
    { name: 'Most used platform', source: 'Most used platform', icon: Activity, note: 'The platform you reported using most often.' },
    { name: 'Academic level', source: 'Academic level', icon: GraduationCap, note: 'The education level you submitted.' },
  ];
  const activityHours = submittedHours(result, 'Average daily usage');
  const sleepHours = submittedHours(result, 'Sleep hours');
  const importance = (evaluation.value?.feature_importance ?? [])
    .filter(({ method, value }) => method === 'permutation' && Number.isFinite(value))
    .sort((a, b) => b.value - a.value);
  const maxImportance = Math.max(0, ...importance.map(({ value }) => Math.abs(value)));
  const topScores = (result.probabilities ?? []).map(({ probability }) => probability).sort((a, b) => b - a);
  const closeScores = topScores.length >= 2 && topScores[0] - topScores[1] <= 0.1;
  const advice = getAdvice(result);
  const test = evaluation.value?.test;
  const needsRetry = stats.status === 'unavailable' || (isApproved && evaluation.status === 'unavailable');

  return <div className="wb-analysis">
    <section className="eval-panel wb-analysis-section">
      <h2><Activity aria-hidden="true" />Understanding Your Prediction</h2>
      <p>{result.is_mock ? 'Demonstration category' : 'Predicted category'} <strong>{result.label}</strong></p>
      <p className="wb-muted">The model compares the submitted inputs with patterns learned from student survey data.</p>
      <ProbabilityCards result={result} />
      {closeScores && <p className="wb-muted">The two highest probabilities are within 10 percentage points. The model assigned similar support to those categories.</p>}
      <p className="wb-disclaimer">{disclaimer}</p>
    </section>

    <section className="eval-panel wb-analysis-section">
      <h2><Clock aria-hidden="true" />Your Digital Habits</h2>
      <div className="wb-habit-grid">
        {habits.map(({ name, source, icon: Icon, note }) => <div className="wb-subcard" key={source}>
          <h3><Icon aria-hidden="true" />{name}</h3><strong>{submitted(result, source) ?? 'Unavailable'}</strong><p className="wb-muted">{note}</p>
        </div>)}
      </div>
      <dl className="wb-demographics">
        <div><dt>Age</dt><dd>{submitted(result, 'Age') ?? 'Unavailable'}</dd></div>
        <div><dt>Gender</dt><dd>{submitted(result, 'Gender') ?? 'Unavailable'}</dd></div>
      </dl>
    </section>

    <section className="eval-panel wb-analysis-section">
      <h2><BarChart3 aria-hidden="true" />How Your Habits Compare</h2>
      <p className="wb-muted">Averages from the original project dataset describe its survey responses. They are not recommended targets.</p>
      {stats.status === 'loading' ? <p role="status">Loading dataset averages…</p>
        : stats.status === 'unavailable' ? <p role="status">Dataset averages are unavailable.</p>
        : <div className="wb-comparison-grid">
          <Comparison name="Daily social media usage" value={activityHours} mean={stats.value?.numeric_summary.Avg_Daily_Usage_Hours?.mean} />
          <Comparison name="Nightly sleep duration" value={sleepHours} mean={stats.value?.numeric_summary.Sleep_Hours_Per_Night?.mean} />
        </div>}
    </section>

    <section className="eval-panel wb-analysis-section">
      <h2><BarChart3 aria-hidden="true" />What Matters Most to Our Model?</h2>
      <p><strong>Global permutation importance for SVM Reduced</strong></p>
      <p className="wb-muted">Shuffling one input at a time measures how much the model’s overall macro F1 changes. These values describe the model across the holdout dataset. They do not explain why you received this category or show causation.</p>
      {isApproved && evaluation.status === 'loading' ? <p role="status">Loading saved feature importance…</p>
        : importance.length ? <ul className="wb-importance">
          {importance.map(({ feature, value, std }) => <li key={feature}>
            <div><span>{featureNames[feature as keyof typeof featureNames] ?? feature}</span><strong>{decimal.format(value)}{std != null && ` ± ${decimal.format(std)}`}</strong></div>
            <div className="wb-signed-track" aria-hidden="true"><span data-negative={value < 0}
              style={{ width: `${maxImportance ? Math.abs(value) / maxImportance * 50 : 0}%` }} /></div>
          </li>)}
        </ul> : <p>Saved permutation importance is unavailable for this result.</p>}
      {importance.length > 0 && <p className="wb-muted">Mean macro F1 drop ± standard deviation, where available. Values left of the center line are negative.</p>}
    </section>

    <section className="eval-panel wb-analysis-section">
      <h2><Lightbulb aria-hidden="true" />Personalized Well-being Recommendations</h2>
      <p className="wb-muted">These suggestions follow simple rules based on your answers and category.</p>
      <ul className="wb-advice">
        {advice.slice(0, 3).map(({ goal, why }) => <li key={goal}><strong>{goal}</strong><p className="wb-muted">{why}</p></li>)}
      </ul>
    </section>

    <section className="eval-panel wb-analysis-section">
      <h2><Target aria-hidden="true" />Your Digital Well-being Action Plan</h2>
      <p className="wb-muted">Pick an optional goal to try. Checkmarks reset when you leave this analysis.</p>
      <ul className="wb-action-plan">{advice.map(({ goal }) => <li key={goal}><label><input type="checkbox" />{goal}</label></li>)}</ul>
    </section>

    <details className="eval-panel wb-analysis-section">
      <summary><Briefcase aria-hidden="true" />How Was Your Result Generated?</summary>
      <p>Approved assessment model <strong>SVM Reduced</strong>. It uses six inputs to avoid relying on potentially target-related survey variables.</p>
      <p>{Object.values(featureNames).join(', ')}.</p>
      <p>{dataset ? `Original dataset: ${dataset.display_name} (${dataset.row_count.toLocaleString()} records and ${dataset.columns.length} columns).`
        : 'Original dataset metadata is unavailable.'}</p>
      {isApproved && evaluation.status === 'loading' ? <p role="status">Loading saved holdout metrics…</p> : test ? <>
        <p className="wb-muted">These holdout metrics describe performance across the project dataset. Your individual probabilities are shown on the Prediction Result page.</p>
        <dl className="wb-performance">
          {([['Accuracy', test.accuracy], ['Macro F1', test.macro_f1], ['Macro ROC-AUC', test.macro_ovr_auc]] as const)
            .map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value == null ? 'Unavailable' : formatProbability.format(value)}</dd></div>)}
        </dl>
      </> : <p>Verified holdout metrics are unavailable for this result.</p>}
    </details>
    {needsRetry && <button type="button" className="wb-button" onClick={() => {
      setStats({ status: 'loading' });
      setEvaluation({ status: 'loading' });
      setAttempt((previous) => previous + 1);
    }}>Retry analysis data</button>}
  </div>;
}
