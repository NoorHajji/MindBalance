import { Link } from 'react-router-dom';
import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import './Home.css';

function BalanceIllustration() {
  const imageRef = useRef<HTMLImageElement>(null);

  function followPointer(event: ReactPointerEvent<HTMLImageElement>) {
    if (event.pointerType !== 'mouse' || !imageRef.current) return;

    const bounds = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
    const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
    imageRef.current.style.transform = `translate3d(${x * 8}px, ${y * 8}px, 0) rotateY(${x * 1.5}deg) rotateX(${-y * 1.5}deg) scale(1.015)`;
  }

  function resetPosition() {
    if (imageRef.current) imageRef.current.style.transform = '';
  }

  return (
    <img
      ref={imageRef}
      className="hero-art"
      src="/images/hero-phone-integrated.png?v=4"
      alt="A phone with screen time, sleep, mood, and prediction insights"
      onPointerMove={followPointer}
      onPointerLeave={resetPosition}
    />
  );
}

function HomeBackdrop() {
  return (
    <svg className="home-backdrop" viewBox="0 0 1600 280" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 120c180-60 275 40 435 28 173-13 215-86 395-63 160 20 230 89 385 52 148-36 248-54 385-10v153H0Z" fill="#eee2fb" fillOpacity=".62" />
      <path d="M0 170c192-49 300 28 470 35 164 7 246-72 422-63 171 9 237 62 374 35 133-27 236-43 334-7v110H0Z" fill="#e4d2f7" fillOpacity=".32" />
    </svg>
  );
}

function FeatureIcon({ kind }: { kind: 'analyze' | 'predict' | 'improve' }) {
  if (kind === 'analyze') {
    return <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 38V27h8v11H8Zm12 0V17h8v21h-8Zm12 0V8h8v30h-8Z" fill="currentColor"/></svg>;
  }

  if (kind === 'predict') {
    return <svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M24 40V13m0 10c-2-8-8-11-14-8-5 2-6 8-2 12-2 5 1 10 6 10 4 0 8-3 10-7Zm0-1c2-8 8-11 14-8 5 2 6 8 2 12 2 5-1 10-6 10-4 0-8-3-10-7ZM24 13c-5-2-5-8 0-11 5 3 5 9 0 11Z"/><path d="M11 19h5m-9 9h6m25-9h-5m9 9h-6M24 2v5"/></svg>;
  }

  return <svg viewBox="0 0 48 48" aria-hidden="true" fill="currentColor"><path d="M39.6 7.1C24.7 5.3 12.1 9.2 8.5 20.3c-2.2 6.8 1.1 13 7 14.3 7.5 1.6 16.2-6 20.5-18.1-1.1 11.4-5.9 19.6-14.1 24.8 14.2-3.1 23.4-17.3 17.7-34.2Z"/><path d="M7 42c7-9 14-14 23-18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/></svg>;
}

const features = [
  { kind: 'analyze' as const, title: 'Analyze', text: 'Explore patterns in students’ social media usage.', href: '/analysis', label: 'Explore social media usage patterns' },
  { kind: 'predict' as const, title: 'Predict', text: 'Estimate your addiction level using ML models.', href: '/personal-info', label: 'Get a prediction' },
  { kind: 'improve' as const, title: 'Improve', text: 'Get personalized tips for a healthier digital life.', href: '/personal-info', label: 'Get personalized well-being tips' },
];

export default function Home() {
  return (
    <div className="home-page">
      <HomeBackdrop />
      <section className="home-hero">
        <div className="hero-copy">
          <span className="eyebrow"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 3.5C12 4 5 8 5 15c0 3.2 2.3 5.5 5.4 5.5 5.8 0 9.8-7.4 10.1-17Z"/><path d="M3 21c3.3-4.7 7.3-8 12.4-10.7"/></svg> Welcome to MindBalance</span>
          <h1>Are Your Social Media<br />Habits <span>in Balance?</span></h1>
          <p className="hero-description">Discover your social media addiction level, explore its impact on your mental well-being, sleep, academic performance, and relationships, using the power of Machine Learning.</p>
          <Link className="primary-cta" to="/personal-info"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4 10 14"/><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/></svg><span>Enter Your Information</span><b aria-hidden="true">→</b></Link>
          <p className="hero-note">Get a personalized prediction in just a few minutes.</p>
        </div>
        <div className="hero-visual"><BalanceIllustration /></div>
      </section>

      <section className="home-highlights" id="what-you-can-do" aria-label="Analyze, predict, and improve">
        {features.map((feature) => <Link className="highlight-card" to={feature.href} aria-label={feature.label} key={feature.title}>
          <span className="highlight-icon"><FeatureIcon kind={feature.kind} /></span>
          <span className="highlight-copy"><strong>{feature.title}</strong><span>{feature.text}</span></span>
        </Link>)}
      </section>
    </div>
  );
}
