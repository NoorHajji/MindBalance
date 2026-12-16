import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight, BarChart3, Check, Download,
  Lightbulb, PieChart, RotateCcw, ListChecks,
} from 'lucide-react';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import PredictionIllustration from '../components/PredictionIllustration';
import { isMockApi } from '../services/api';
import type { PredictionResponse } from '../types/api';
import './PredictionResult.css';

const recommendations = [
  'Set a daily limit for social media use that fits your routine.',
  'Try keeping a consistent bedtime and wake-up time.',
  'Make time for offline activities like reading, exercise, or seeing friends.',
];

const disclaimer = 'This prediction is for educational purposes only and is not a medical or psychological diagnosis.';
const formatProbability = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 });

function saveResult(result: PredictionResponse, isDemo: boolean) {
  const summary = [
    isDemo ? 'MindBalance – demo result' : 'MindBalance – prediction result',
    `Level: ${result.label}`,
    '',
    ...result.probabilities.map(({ label, probability }) => `${label}: ${formatProbability.format(probability)}`),
    '',
    'Digital well-being recommendations',
    ...recommendations.map((recommendation) => `• ${recommendation}`),
    '',
    disclaimer,
  ].join('\n');
  const url = URL.createObjectURL(new Blob([summary], { type: 'text/plain;charset=utf-8' }));
  const download = document.createElement('a');
  download.href = url;
  download.download = isDemo ? 'mindbalance-demo-result.txt' : 'mindbalance-prediction-result.txt';
  document.body.append(download);
  download.click();
  download.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function PredictionResult() {
  const location = useLocation();
  const state = location.state as { prediction?: PredictionResponse } | null;
  const result = state?.prediction?.is_mock === isMockApi ? state?.prediction : undefined;
  const isDemo = result?.is_mock === true;
  const [showDetails, setShowDetails] = useState(false);
  const detailsTitleRef = useRef<HTMLHeadingElement>(null);
  const predictedProbability = result?.probabilities.find(({ class_id }) => class_id === result.class_id)?.probability;
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (showDetails) detailsTitleRef.current?.focus();
  }, [showDetails]);

  if (!result) {
    return (
      <article className="prediction-result">
        <div className="prediction-art"><PredictionIllustration /></div>
        <div className="prediction-panel">
          <div className="prediction-headline"><h1 ref={titleRef} tabIndex={-1}>Your Prediction Result</h1></div>
          <p className="prediction-intro">Complete the assessment to see your result.</p>
          <div className="prediction-actions"><Link to="/personal-info">Start Assessment <ArrowRight aria-hidden="true" /></Link></div>
          <p className="prediction-disclaimer">{disclaimer}</p>
        </div>
      </article>
    );
  }

  return (
    <article className="prediction-result">
      <div className="prediction-art">
        <PredictionIllustration />
      </div>

      <div className="prediction-panel">
        <div className="prediction-headline">
          <h1 ref={titleRef} tabIndex={-1}>Your Social Media Addiction Level</h1>
          <span className="prediction-level" data-level={result.label.toLowerCase()}>
            <BarChart3 aria-hidden="true" />{result.label}
          </span>
        </div>
        <p className="prediction-intro">
          {isDemo
            ? 'Demonstration result with fixed example probabilities.'
            : `The assessment returned a ${result.label.toLowerCase()} category based on the submitted habits.`}
        </p>
        {isDemo && <p className="prediction-model">Demo result · mock API</p>}

        <div className="prediction-details">
          <section className="prediction-card">
            <h2><PieChart aria-hidden="true" />Prediction Probabilities</h2>
            {result.probabilities.length ? (
              <ul className="prediction-probabilities">
                {result.probabilities.map(({ class_id, label, probability }) => (
                  <li key={class_id} data-selected={class_id === result.class_id}>
                    <span>{label}</span>
                    <span className="prediction-track" aria-hidden="true">
                      <span style={{ width: `${probability * 100}%` }} />
                    </span>
                    <strong>{formatProbability.format(probability)}</strong>
                  </li>
                ))}
              </ul>
            ) : <p>Class probabilities are unavailable for this result.</p>}
          </section>

          <section className="prediction-card">
            <h2><ListChecks aria-hidden="true" />Submitted Model Inputs</h2>
            {result.inputs?.length ? (
              <ul className="prediction-factors">
                {result.inputs.map(({ label, value }) => <li key={label}>{label}: {value}</li>)}
              </ul>
            ) : <p>Submitted input details are unavailable for this result.</p>}
          </section>
        </div>

        <section className="prediction-card prediction-recommendations">
          <h2><Lightbulb aria-hidden="true" />General Wellness Recommendations</h2>
          <ul>
            {recommendations.map((recommendation) => (
              <li key={recommendation}>
                <span className="prediction-check"><Check size={14} aria-hidden="true" /></span>
                {recommendation}
              </li>
            ))}
          </ul>
        </section>

        <div className="prediction-actions">
          <Link to="/personal-info"><RotateCcw aria-hidden="true" />Try Again</Link>
          <button type="button" className="prediction-save" onClick={() => saveResult(result, isDemo)}><Download aria-hidden="true" />Save Result</button>
          <button type="button" aria-expanded={showDetails} onClick={() => setShowDetails(!showDetails)}>
            <BarChart3 aria-hidden="true" />
            {showDetails ? 'Hide Detailed Analysis' : 'View Detailed Analysis'}
            <ArrowRight aria-hidden="true" />
          </button>
        </div>
        {showDetails && (
          <section id="personal-prediction-details" className="prediction-card prediction-personal-details">
            <h2 ref={detailsTitleRef} tabIndex={-1}>
              <BarChart3 aria-hidden="true" />Detailed Analysis
            </h2>
            <p>
              {isDemo ? 'This demonstration' : 'The assessment'} estimated the <strong>{result.label}</strong> category
              {predictedProbability !== undefined && <> with a model probability of <strong>{formatProbability.format(predictedProbability)}</strong></>}.
            </p>
            <p>Individual model explanations are unavailable for this result.</p>
          </section>
        )}
        <p className="prediction-disclaimer">{disclaimer}</p>
      </div>
    </article>
  );
}
