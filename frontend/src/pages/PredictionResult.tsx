import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight, BarChart3, BedDouble, Check, Clock3, Download, GraduationCap,
  Lightbulb, PieChart, RotateCcw, Star,
} from 'lucide-react';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import PredictionIllustration from '../components/PredictionIllustration';
import type { PredictionResultData } from '../types/prediction';
import './PredictionResult.css';

const demoResult: PredictionResultData = {
  level: 'Moderate',
  modelName: 'Demo preview',
  inputs: [
    { label: 'Average daily usage', value: '5 hours' },
    { label: 'Sleep per night', value: '6 hours' },
    { label: 'Reported academic impact', value: 'Yes' },
  ],
  probabilities: [
    { label: 'Low', probability: 0.18 },
    { label: 'Moderate', probability: 0.64 },
    { label: 'High', probability: 0.18 },
  ],
  factors: [
    { label: 'Average daily usage', value: '5 hours' },
    { label: 'Sleep hours', value: '6 hours' },
    { label: 'Academic performance impact', value: 'Yes' },
  ],
  recommendations: [
    'Set a daily limit for social media usage.',
    'Try keeping a consistent bedtime and wake-up time.',
    'Make time for offline activities like exercise, reading, or seeing friends.',
  ],
};

const disclaimer = 'This prediction is for educational purposes only and is not a medical or psychological diagnosis.';
const formatProbability = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 });

function saveResult(result: PredictionResultData, isDemo: boolean) {
  const summary = [
    isDemo ? 'MindBalance – demo result' : 'MindBalance – prediction result',
    `Level: ${result.level}`,
    `Model: ${result.modelName}`,
    '',
    ...result.probabilities.map(({ label, probability }) => `${label}: ${formatProbability.format(probability)}`),
    '',
    'Digital well-being recommendations',
    ...result.recommendations.map((recommendation) => `• ${recommendation}`),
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
  const state = location.state as { prediction?: PredictionResultData } | null;
  const isDemo = !state?.prediction;
  const result = state?.prediction ?? demoResult;
  const [showDetails, setShowDetails] = useState(false);
  const detailsTitleRef = useRef<HTMLHeadingElement>(null);
  const predictedProbability = result.probabilities.find(({ label }) => label === result.level)?.probability;
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (showDetails) detailsTitleRef.current?.focus();
  }, [showDetails]);

  return (
    <article className="prediction-result">
      <div className="prediction-art">
        <PredictionIllustration />
      </div>

      <div className="prediction-panel">
        <div className="prediction-kicker">
          <span className="prediction-check"><Check size={16} aria-hidden="true" /></span>
          Your Prediction Result
        </div>

        <div className="prediction-headline">
          <h1 ref={titleRef} tabIndex={-1}>Your Social Media Addiction Level</h1>
          <span className="prediction-level" data-level={result.level.toLowerCase()}>
            <BarChart3 aria-hidden="true" />{result.level}
          </span>
        </div>
        <p className="prediction-intro">
          {isDemo
            ? 'This example shows how a moderate prediction and its supporting details will appear.'
            : `${result.fullName ? `${result.fullName}, the model` : 'The model'} estimated a ${result.level.toLowerCase()} category based on the submitted habits.`}
        </p>
        <p className="prediction-model">
          {isDemo ? 'Demo result · illustrative values and factors' : `Model: ${result.modelName}`}
        </p>

        <div className="prediction-details">
          <section className="prediction-card">
            <h2><PieChart aria-hidden="true" />Prediction Probabilities</h2>
            <ul className="prediction-probabilities">
              {result.probabilities.map(({ label, probability }) => (
                <li key={label} data-selected={label === result.level}>
                  <span>{label}</span>
                  <span className="prediction-track" aria-hidden="true">
                    <span style={{ width: formatProbability.format(probability).replace(/\s/g, '') }} />
                  </span>
                  <strong>{formatProbability.format(probability)}</strong>
                </li>
              ))}
            </ul>
          </section>

          <section className="prediction-card">
            <h2><Star aria-hidden="true" />Key Influencing Factors</h2>
            {result.factors?.length ? (
              <ul className="prediction-factors">
                {result.factors.map(({ label, value }) => {
                  const Icon = label === 'Average daily usage' ? Clock3
                    : label === 'Sleep hours' ? BedDouble
                    : label === 'Academic performance impact' ? GraduationCap : Star;
                  return <li key={label}><Icon aria-hidden="true" /><span>{label}: {value}</span></li>;
                })}
              </ul>
            ) : <p>Factor explanations are unavailable for this result.</p>}
          </section>
        </div>

        <section className="prediction-card prediction-recommendations">
          <h2><Lightbulb aria-hidden="true" />Personalized Recommendations</h2>
          <ul>
            {result.recommendations.map((recommendation) => (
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
              {isDemo ? 'Demo prediction' : result.modelName} estimated the <strong>{result.level}</strong> category
              {predictedProbability !== undefined && <> with a model probability of <strong>{formatProbability.format(predictedProbability)}</strong></>}.
            </p>
            <h3>{isDemo ? 'Example assessment answers' : 'Your assessment answers'}</h3>
            {result.inputs?.length ? (
              <dl>
                {result.inputs.map(({ label, value }) => (
                  <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                ))}
              </dl>
            ) : <p>Assessment answers are unavailable for this prediction.</p>}
          </section>
        )}
        <p className="prediction-disclaimer">{disclaimer}</p>
      </div>
    </article>
  );
}
