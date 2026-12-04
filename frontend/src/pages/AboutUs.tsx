import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
// @ts-ignore
import './AboutUs.css';

interface TeamMember {
  name: string;
  initials: string;
}

interface QuizQuestion {
  statement: string;
  isFact: boolean;
  explanation: string;
}

const TEAM_MEMBERS: TeamMember[] = [
  {
    name: 'Rama Odeh',
    initials: 'RO',
  },
  {
    name: 'Noor Hajji',
    initials: 'NH',
  },
  {
    name: 'Lina Saif',
    initials: 'LS',
  },
  {
    name: 'Noor Salah',
    initials: 'NS',
  },
];

const QUIZ_ITEMS: QuizQuestion[] = [
  {
    statement: '“Checking social media right before sleep only affects how fast you fall asleep, not sleep depth.”',
    isFact: false,
    explanation: 'Myth! Late-night scrolling suppresses melatonin and reduces restorative REM sleep cycles.',
  },
  {
    statement: '“Switching between studying and social notifications can take up to 15 minutes to regain deep focus.”',
    isFact: true,
    explanation: 'Fact! Frequent context switching fragments working memory even during brief 10-second checks.',
  },
  {
    statement: '“Using social media for 4+ hours daily shows a measurable link with higher student stress scores.”',
    isFact: true,
    explanation: 'Fact! Higher daily screen exposure correlates with elevated digital fatigue and conflicts.',
  },
  {
    statement: '“Total screen time matters more than the time of day you use your phone.”',
    isFact: false,
    explanation: 'Myth! Late-night usage and sleep disruption often carry a stronger impact on mood than daytime use.',
  },
];

export default function AboutUs() {
  const navigate = useNavigate();
  const [quizIndex, setQuizIndex] = useState<number>(0);
  const [userGuess, setUserGuess] = useState<boolean | null>(null);
  const [score, setScore] = useState<number>(0);

  const currentQuestion = QUIZ_ITEMS[quizIndex];
  const isCorrect = userGuess !== null && userGuess === currentQuestion.isFact;

  const handleGuess = (guess: boolean) => {
    setUserGuess(guess);
    if (guess === currentQuestion.isFact) {
      setScore((prev) => prev + 1);
    }
  };

  const handleNextQuestion = () => {
    setUserGuess(null);
    if (quizIndex + 1 === QUIZ_ITEMS.length) {
      setScore(0);
    }
    setQuizIndex((prev) => (prev + 1) % QUIZ_ITEMS.length);
  };

  return (
    <div className="about-wrapper">
      <div className="about-card">
        {/* App Overview Header */}
        <div className="about-header">
          <span className="about-badge">About MindBalance</span>
          <h1 className="about-title">
            Understanding Digital Habits &amp; <span>Well-Being</span>
          </h1>
          <p className="about-lead">
            MindBalance is an interactive machine learning web application designed to help students
            explore how daily social media usage, sleep routines, and online interactions shape
            academic focus and mental well-being.
          </p>
        </div>

        {/* 3 App Pillars */}
        <div className="about-pillars">
          <div className="about-pillar-card">
            <div className="about-pillar-icon">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                <path d="M12 20V10" />
                <path d="M18 20V4" />
                <path d="M6 20v-4" />
              </svg>
            </div>
            <h3 className="about-pillar-title">Data-Driven Insights</h3>
            <p className="about-pillar-desc">
              Built on real student behavioral datasets to uncover clear relationships between
              screen exposure, sleep duration, and daily stress levels.
            </p>
          </div>

          <div className="about-pillar-card">
            <div className="about-pillar-icon">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                <circle cx="12" cy="12" r="3" />
                <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48 2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48 2.83-2.83" />
              </svg>
            </div>
            <h3 className="about-pillar-title">ML-Powered Prediction</h3>
            <p className="about-pillar-desc">
              Evaluates trained machine learning models to provide instant, transparent assessments
              tailored to your personal routine.
            </p>
          </div>

          <div className="about-pillar-card">
            <div className="about-pillar-icon">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
            </div>
            <h3 className="about-pillar-title">Student-Centered Balance</h3>
            <p className="about-pillar-desc">
              Encourages healthier boundaries with technology without judgment—turning self-awareness
              into small, sustainable daily habits.
            </p>
          </div>
        </div>

        {/* Meet the Team + Interactive Mini-Game */}
        <div className="about-interactive-grid">
          {/* Meet the Team */}
          <div className="about-team-box">
            <div className="about-team-header">
              <span className="about-section-label">Meet the Team</span>
              <span className="about-team-sub">CS · Machine Learning Project</span>
            </div>

            <div className="about-team-grid">
              {TEAM_MEMBERS.map((member) => (
                <div key={member.name} className="about-member-card">
                  <div className="about-member-avatar">{member.initials}</div>
                  <div className="about-member-info">
                    <span className="about-member-name">{member.name}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Cute Interactive Myth vs. Fact Game */}
          <div className="about-quiz-box">
            <div className="about-quiz-top">
              <span className="about-section-label">Mini Check · Myth or Fact?</span>
              <span className="about-quiz-counter">
                Q{quizIndex + 1}/{QUIZ_ITEMS.length} · Score: {score}
              </span>
            </div>

            <p className="about-quiz-statement">{currentQuestion.statement}</p>

            {userGuess === null ? (
              <div className="about-quiz-actions">
                <button
                  type="button"
                  className="about-quiz-choice"
                  onClick={() => handleGuess(false)}
                >
                  Myth
                </button>
                <button
                  type="button"
                  className="about-quiz-choice"
                  onClick={() => handleGuess(true)}
                >
                  Fact
                </button>
              </div>
            ) : (
              <div className="about-quiz-feedback">
                <p className="about-quiz-feedback-text">
                  <strong className={isCorrect ? 'correct' : 'wrong'}>
                    {isCorrect ? 'Spot on! ' : 'Not quite! '}
                  </strong>
                  {currentQuestion.explanation}
                </p>
                <button
                  type="button"
                  className="about-quiz-next"
                  onClick={handleNextQuestion}
                >
                  {quizIndex + 1 === QUIZ_ITEMS.length ? 'Play Again ↻' : 'Next →'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="about-footer">
          <span className="about-note">
            ⓘ MindBalance is an academic machine learning project intended for educational awareness.
          </span>
          <button
            type="button"
            className="about-cta"
            onClick={() => navigate('/prediction')}
          >
            Start Your Assessment →
          </button>
        </div>
      </div>
    </div>
  );
}