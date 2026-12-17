import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import PredictionAnalysis from '../components/PredictionAnalysis';
import { isMockApi } from '../services/api';
import type { PredictionResponse } from '../types/api';
import './ModelEvaluation.css';
import './PredictionResult.css';

export default function PredictionAnalysisPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const heading = useRef<HTMLHeadingElement>(null);
  const state = location.state as { prediction?: PredictionResponse } | null;
  const result = state?.prediction?.is_mock === isMockApi ? state?.prediction : undefined;

  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [location.key]);

  return (
    <div className="eval-wrapper prediction-analysis-page">
      <article className="eval-card" aria-labelledby="wb-analysis-title">
        <header className="eval-header">
          <div className="eval-header-text">
            <h1 className="eval-title" id="wb-analysis-title" ref={heading} tabIndex={-1}>Your Detailed Analysis</h1>
            <p className="eval-subtitle">A closer look at your digital habits and assessment results.</p>
          </div>
          {result && <button className="wb-button" type="button" onClick={() => navigate(-1)}>
            <ArrowLeft aria-hidden="true" />Back to Results
          </button>}
        </header>
        {result ? <PredictionAnalysis result={result} /> : (
          <section className="eval-panel wb-analysis-section wb-empty">
            <p>Complete an assessment to see the analysis of your digital habits.</p>
            <Link className="wb-button wb-primary" to="/personal-info">Start Assessment <ArrowRight aria-hidden="true" /></Link>
          </section>
        )}
      </article>
    </div>
  );
}
