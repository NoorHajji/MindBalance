import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, BarChart3, Check, Download, Lightbulb, ListChecks, PieChart, RotateCcw } from 'lucide-react';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import { categoryCopy, disclaimer, formatProbability, getAdvice, formatSubmittedInputs, ProbabilityCards, unavailableProbabilities } from '../components/PredictionAnalysis';
import AgeRangeWarning from '../components/AgeRangeWarning';
import PredictionIllustration from '../components/PredictionIllustration';
import { isMockApi } from '../services/api';
import type { PredictionResponse } from '../types/api';
import './PredictionResult.css';

function saveResult(result: PredictionResponse) {
  const summary = [
    result.is_mock ? 'MindBalance demo result' : 'MindBalance digital well-being result',
    `Predicted category: ${result.label}`,
    '',
    ...(result.probabilities?.length
      ? result.probabilities.map(({ label, probability }) => `${label}: ${formatProbability.format(probability)}`)
      : [unavailableProbabilities]),
    '',
    'Suggested well-being goals',
    ...getAdvice(result).map(({ goal }) => `- ${goal}`),
    '',
    disclaimer,
  ].join('\n');
  const url = URL.createObjectURL(new Blob([summary], { type: 'text/plain;charset=utf-8' }));
  const download = document.createElement('a');
  download.href = url;
  download.download = result.is_mock ? 'mindbalance-demo-result.txt' : 'mindbalance-prediction-result.txt';
  document.body.append(download);
  download.click();
  download.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function CategoryGauge({ result }: { result: PredictionResponse }) {
  const angle = { Low: -60, Moderate: 0, High: 60 }[result.label];
  return (
    <svg className="wb-gauge" viewBox="0 0 340 182" role="img" aria-label={`Category gauge points to ${result.label}`}>
      <path className="wb-gauge-low" d="M32 146a138 138 0 0 1 63-116" />
      <path className="wb-gauge-moderate" d="M105 24a138 138 0 0 1 130 0" />
      <path className="wb-gauge-high" d="M245 30a138 138 0 0 1 63 116" />
      <g className="wb-needle" style={{ transform: `rotate(${angle}deg)` }}>
        <path d="M163 145 170 48 177 145Z" />
      </g>
      <circle className="wb-pivot" cx="170" cy="145" r="10" />
      <text x="39" y="175" textAnchor="middle">Low</text>
      <text x="170" y="175" textAnchor="middle">Moderate</text>
      <text x="301" y="175" textAnchor="middle">High</text>
    </svg>
  );
}

export default function PredictionResult() {
  const location = useLocation();
  const state = location.state as { prediction?: PredictionResponse; submittedAge?: number } | null;
  const result = state?.prediction?.is_mock === isMockApi ? state?.prediction : undefined;
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, [location.key]);

  const submittedAge = state?.submittedAge ?? Number(result?.inputs?.find(({ label }) => label.toLowerCase() === 'age')?.value.replace(/\s+years?$/i, ''));
  const probability = result?.probabilities?.find(({ class_id }) => class_id === result.class_id)?.probability;

  return (
    <article className="prediction-result">
      <div className="prediction-shell">
        <div className="prediction-art" aria-hidden="true"><PredictionIllustration /></div>
        <div className="prediction-panel">
          <header className="wb-header">
            <h1 ref={titleRef} tabIndex={-1}>Your Digital Well-being Results</h1>
          </header>

          {result ? <>
            {result.is_mock && <p className="wb-demo">Demo result · Mock API</p>}
            <section className="wb-hero wb-panel" data-probabilities={Boolean(result.probabilities?.length)} aria-labelledby="wb-category">
              {result.probabilities?.length ? <CategoryGauge key={location.key} result={result} /> : null}
              <div className="wb-category-summary">
                <p className="wb-category-caption">Predicted category</p>
                <h2 id="wb-category" className="wb-category" data-level={result.label.toLowerCase()}>{result.label}</h2>
                {probability != null && <p className="wb-probability-caption">
                  {formatProbability.format(probability)} model probability for {result.label}</p>}
                <p className="wb-copy">{categoryCopy[result.label]}</p>
              </div>
            </section>

            <AgeRangeWarning age={submittedAge} />

            <div className="prediction-details">
              <section className="wb-panel prediction-card" aria-labelledby="wb-probabilities">
                <h2 id="wb-probabilities"><PieChart aria-hidden="true" />Prediction Probabilities</h2>
                <ProbabilityCards result={result} />
                <p className="wb-muted">Category probabilities describe model estimates. They do not measure severity or medical risk.</p>
              </section>

              <section className="wb-panel prediction-card">
                <h2><ListChecks aria-hidden="true" />Submitted Model Inputs</h2>
                <dl className="prediction-factors">
                  {formatSubmittedInputs(result).map(({ label, value }) => <div key={label}>
                    <dt>{label}</dt><dd>{value ?? 'Unavailable'}</dd>
                  </div>)}
                </dl>
              </section>
            </div>

            <section className="wb-panel prediction-card prediction-recommendations">
              <h2><Lightbulb aria-hidden="true" />General Wellness Recommendations</h2>
              <ul>
                <li><Check aria-hidden="true" />Set a daily social media limit that fits your routine.</li>
                <li><Check aria-hidden="true" />Keep a consistent bedtime and wake-up time.</li>
                <li><Check aria-hidden="true" />Make time for offline activities you enjoy.</li>
              </ul>
            </section>

            <div className="wb-actions prediction-actions">
              <Link className="wb-button" to="/personal-info"><RotateCcw aria-hidden="true" />Try Again</Link>
              <button className="wb-button wb-primary" type="button" onClick={() => saveResult(result)}><Download aria-hidden="true" />Save Result</button>
              <Link className="wb-button" to="/prediction-analysis" state={{ prediction: result }}>
                <BarChart3 aria-hidden="true" />View Detailed Analysis<ArrowRight aria-hidden="true" />
              </Link>
            </div>
          </> : <div className="wb-empty">
            <p>Complete the assessment to see your result.</p>
            <Link className="wb-button wb-primary" to="/personal-info">Start Assessment <ArrowRight aria-hidden="true" /></Link>
          </div>}
          <p className="wb-disclaimer">{disclaimer}</p>
        </div>
      </div>
    </article>
  );
}
