import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AgeRangeWarning from '../components/AgeRangeWarning';
import { ApiError } from '../services/api';
import { predictAssessment } from '../services/predictionService';
// @ts-ignore
import './Prediction.css';

interface FormData {
  fullName: string;
  age: string;
  gender: string;
  academicLevel: string;
  dailyUsageHours: string;
  platform: string;
  sleepHours: string;
  bedtimeHabit: string;
  academicImpact: string;
  moodState: string;
  mentalScore: string;
  conflicts: string;
}

const MOOD_OPTIONS = [
  {
    id: 'Drained',
    score: '2',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <path d="M16 16s-1.5-2-4-2-4 2-4 2" />
        <line x1="9" y1="9" x2="9.01" y2="9" />
        <line x1="15" y1="9" x2="15.01" y2="9" />
      </svg>
    ),
  },
  {
    id: 'Anxious',
    score: '4',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <path d="M8 15h8" />
        <line x1="9" y1="9" x2="9.01" y2="9" />
        <line x1="15" y1="9" x2="15.01" y2="9" />
      </svg>
    ),
  },
  {
    id: 'Neutral',
    score: '6',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <line x1="8" y1="15" x2="16" y2="15" />
        <line x1="9" y1="9" x2="9.01" y2="9" />
        <line x1="15" y1="9" x2="15.01" y2="9" />
      </svg>
    ),
  },
  {
    id: 'Calm',
    score: '8',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <path d="M8 14s1.5 2 4 2 4-2 4-2" />
        <line x1="9" y1="9" x2="9.01" y2="9" />
        <line x1="15" y1="9" x2="15.01" y2="9" />
      </svg>
    ),
  },
  {
    id: 'Energized',
    score: '10',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <path d="M8 13s1.5 3 4 3 4-3 4-3" />
        <path d="M9 9l.01 0" />
        <path d="M15 9l.01 0" />
      </svg>
    ),
  },
];

const BEDTIME_HABITS = [
  '1h+ before sleep',
  'Right before sleep',
  'Wake up to check',
];

export default function Prediction() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const pending = useRef(false);
  const active = useRef(false);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  const [formData, setFormData] = useState<FormData>({
    fullName: '',
    age: '',
    gender: '',
    academicLevel: '',
    dailyUsageHours: '',
    platform: '',
    sleepHours: '',
    bedtimeHabit: '',
    academicImpact: '',
    moodState: '',
    mentalScore: '',
    conflicts: '',
  });

  const handleChange = (field: keyof FormData, value: string) => {
    if (pending.current) return;
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (error) setError('');
  };

  const handleSelectMood = (moodId: string, defaultScore: string) => {
    if (pending.current) return;
    setFormData((prev) => ({
      ...prev,
      moodState: moodId,
      mentalScore: defaultScore,
    }));
    if (error) setError('');
  };

  const validatePersonalInputs = () => {
    const age = Number(formData.age);
    if (!Number.isInteger(age) || age < 1 || age > 120) {
      setError('Please enter a whole-number age between 1 and 120.');
      return false;
    }
    if (!formData.gender || !formData.academicLevel) {
      setError('Please select your gender and academic level.');
      return false;
    }
    return true;
  };

  const handleContinue = () => {
    if (!validatePersonalInputs()) return;
    setError('');
    setStep(2);
  };

  const handleGetPrediction = async () => {
    if (pending.current) return;
    if (!validatePersonalInputs()) {
      setStep(1);
      return;
    }
    const usage = Number(formData.dailyUsageHours);
    if (!formData.dailyUsageHours.trim() || !Number.isFinite(usage) || usage < 0 || usage > 24) {
      setError('Please enter your average daily usage hours (0–24).');
      return;
    }
    if (!formData.platform) {
      setError('Please select your most used platform.');
      return;
    }
    const sleep = Number(formData.sleepHours);
    if (!formData.sleepHours.trim() || !Number.isFinite(sleep) || sleep < 0 || sleep > 24) {
      setError('Please enter your sleep hours per night (0–24).');
      return;
    }

    pending.current = true;
    setSubmitting(true);
    setError('');
    try {
      const prediction = await predictAssessment({
        Age: Number(formData.age),
        Gender: formData.gender,
        Academic_Level: formData.academicLevel,
        Avg_Daily_Usage_Hours: usage,
        Most_Used_Platform: formData.platform,
        Sleep_Hours_Per_Night: sleep,
      });
      if (active.current) navigate('/prediction-result', { state: { prediction, submittedAge: Number(formData.age) } });
    } catch (failure) {
      if (active.current) {
        const message = failure instanceof Error ? failure.message : 'Could not get a prediction.';
        const details = failure instanceof ApiError
          ? failure.details.map(({ field, message }) => field ? field + ': ' + message : message)
          : [];
        setError([message, ...details, 'Check your answers or try again.'].join(' '));
      }
    } finally {
      pending.current = false;
      if (active.current) setSubmitting(false);
    }
  };

  const completedFields = [
    formData.age, formData.gender, formData.academicLevel,
    formData.dailyUsageHours, formData.platform, formData.sleepHours,
  ].filter(Boolean).length;

  const completionPercent = Math.round((completedFields / 6) * 100);

  const getUsageHint = () => {
    if (formData.dailyUsageHours === '') return null;
    const val = Number(formData.dailyUsageHours);
    if (val <= 3) return { text: 'Balanced daily screen time', cls: 'good' };
    if (val <= 5.5) return { text: 'Moderate daily usage', cls: 'warn' };
    return { text: 'High daily screen exposure', cls: 'high' };
  };

  const getSleepHint = () => {
    if (formData.sleepHours === '') return null;
    const val = Number(formData.sleepHours);
    if (val >= 7 && val <= 9) return { text: 'Recommended healthy sleep range', cls: 'good' };
    if (val >= 6) return { text: 'Slightly below recommended 7–8h', cls: 'warn' };
    return { text: 'Sleep deficit detected', cls: 'high' };
  };

  const usageHint = getUsageHint();
  const sleepHint = getSleepHint();

  return (
    <div className="pred-wrapper">
      <div className="pred-card">
        {/* Left Illustration & Live Profile Summary Column */}
        <div className="pred-left">
          <div className="pred-ambient-orb" />

          <div className="pred-illustration-box">
            <svg viewBox="0 0 320 300" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="160" cy="145" r="118" fill="#E3D8FF" />
              <g className="float-slow">
                <g transform="translate(52, 42)">
                  <circle cx="24" cy="24" r="22" fill="#FFFFFF" />
                  <path d="M24 14L10 21L24 28L38 21L24 14Z" fill="#5B46B8" />
                  <path d="M15 24V31C15 33 19 35 24 35C29 35 33 33 33 31V24" stroke="#5B46B8" strokeWidth="2.2" strokeLinecap="round" />
                </g>
              </g>
              <g className="float-medium">
                <g transform="translate(135, 22)">
                  <circle cx="22" cy="22" r="20" fill="#FFFFFF" />
                  <path d="M22 31C22 31 12 24.5 12 18C12 15 14.5 13 17.2 13C19.2 13 21 14 22 15.6C23 14 24.8 13 26.8 13C29.5 13 32 15 32 18C32 24.5 22 31 22 31Z" fill="#EC4899" />
                </g>
              </g>
              <g className="float-fast">
                <g transform="translate(222, 68)">
                  <circle cx="24" cy="24" r="22" fill="#FFFFFF" />
                  <rect x="14" y="25" width="4" height="9" rx="2" fill="#8B76E8" />
                  <rect x="22" y="19" width="4" height="15" rx="2" fill="#6852D6" />
                  <rect x="30" y="13" width="4" height="21" rx="2" fill="#5B46B8" />
                </g>
              </g>

              <circle cx="155" cy="112" r="32" fill="#FDBA8C" />
              <path d="M123 110C123 86 140 74 158 76C177 78 188 94 186 116C186 116 177 96 155 96C136 96 123 110 123 110Z" fill="#271D59" />
              <circle cx="136" cy="74" r="14" fill="#271D59" />
              <rect x="116" y="102" width="11" height="22" rx="5.5" fill="#EDE9FE" stroke="#5B46B8" strokeWidth="2.5" />
              <path d="M122 102C122 82 140 72 158 72" stroke="#5B46B8" strokeWidth="4" strokeLinecap="round" />
              <circle cx="152" cy="112" r="2.5" fill="#1F1B38" />
              <circle cx="168" cy="112" r="2.5" fill="#1F1B38" />
              <path d="M156 123C159 126 164 126 167 123" stroke="#9A3412" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M108 195C108 162 128 144 156 144C184 144 202 162 202 195H108Z" fill="#9E8CE8" />
              <rect x="44" y="195" width="76" height="13" rx="6" fill="#5B46B8" />
              <rect x="48" y="208" width="72" height="13" rx="6" fill="#C4B8F7" />
              <rect x="42" y="221" width="78" height="14" rx="6" fill="#4A379E" />
              <path d="M156 176H236L224 234H144L156 176Z" fill="#6852D6" />
              <rect x="122" y="232" width="118" height="8" rx="4" fill="#4A379E" />
              <circle cx="192" cy="205" r="11" fill="#EDE9FE" opacity="0.9" />
              <rect x="124" y="208" width="22" height="24" rx="5" fill="#DDD6FE" />
              <path d="M135 223C135 223 129 219 129 215.5C129 214 130.5 213 132 213C133.2 213 134.3 213.7 135 214.7C135.7 213.7 136.8 213 138 213C139.5 213 141 214 141 215.5C141 219 135 223 135 223Z" fill="#5B46B8" />
            </svg>
          </div>

          {/* Live Profile Snapshot Card */}
          {completedFields > 0 && (
            <div className="pred-live-card">
              <div className="pred-live-header">
                <span className="pred-live-title">
                  <span className="pred-live-dot" /> Live Profile Summary
                </span>
                <span className="pred-live-percent">{completionPercent}% Ready</span>
              </div>
              <div className="pred-live-bar">
                <div
                  className="pred-live-bar-fill"
                  style={{ width: `${completionPercent}%` }}
                />
              </div>
              <div className="pred-live-tags">
                {formData.fullName.trim() && (
                  <span className="pred-live-tag">{formData.fullName.trim()}</span>
                )}
                {formData.age && <span className="pred-live-tag">{formData.age} yrs</span>}
                {formData.academicLevel && (
                  <span className="pred-live-tag">{formData.academicLevel}</span>
                )}
                {formData.platform && (
                  <span className="pred-live-tag">{formData.platform}</span>
                )}
                {formData.dailyUsageHours && (
                  <span className="pred-live-tag">{formData.dailyUsageHours}h/day</span>
                )}
                {formData.sleepHours && (
                  <span className="pred-live-tag">{formData.sleepHours}h sleep</span>
                )}
                {formData.bedtimeHabit && (
                  <span className="pred-live-tag">{formData.bedtimeHabit}</span>
                )}
                {formData.moodState && (
                  <span className="pred-live-tag">Mood: {formData.moodState}</span>
                )}
              </div>
            </div>
          )}

          {/* Clean Home-Matched Tip Card */}
          <div className="pred-tip-box">
            <div className="pred-tip-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                <path d="M6 12v5c3 3 9 3 12 0v-5" />
              </svg>
            </div>
            <div className="pred-tip-content">
              <span className="pred-tip-heading">
                {step === 1 ? 'Why We Ask This' : 'Personalized Assessment'}
              </span>
              <p className="pred-tip-text">
                {step === 1
                  ? 'Age, gender, and academic level are used in the assessment.'
                  : 'Daily usage, most-used platform, and nightly sleep are used in the assessment.'}
              </p>
            </div>
          </div>
        </div>

        {/* Right Interactive Form Column */}
        <div className="pred-right">
          <div key={step} className="pred-step-content">
            <span className="pred-badge">Step {step} of 2</span>

            {step === 1 ? (
              <>
                <h1 className="pred-title">
                  Tell Us About <span>You</span>
                </h1>
                <p className="pred-subtitle">
                  Enter your basic information to begin your assessment.
                </p>
              </>
            ) : (
              <>
                <h1 className="pred-title">
                  Complete Your <span>Assessment</span>
                </h1>
                <p className="pred-subtitle">
                  Fill in the rest of your digital habits to get your prediction.
                </p>
              </>
            )}

            {/* Stepper Progress Indicator */}
            <div className="pred-stepper">
              <div className="pred-step-item">
                <div className="pred-step-circle active">
                  {step === 2 ? '✓' : '1'}
                </div>
                <span className="pred-step-label active">Your Information</span>
              </div>

              <div className="pred-step-line">
                <div
                  className="pred-step-line-fill"
                  style={{ width: step === 1 ? '45%' : '100%' }}
                />
              </div>

              <div className="pred-step-item">
                <div className={`pred-step-circle ${step === 2 ? 'active' : ''}`}>2</div>
                <span className={`pred-step-label ${step === 2 ? 'active' : ''}`}>Assessment</span>
              </div>
            </div>

            {/* STEP 1 FORM */}
            {step === 1 && (
              <div className="pred-form">
                <div className="pred-row">
                  <label className="pred-label">
                    <span className="pred-label-icon">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                    </span>
                    Full Name (optional, for this form only)
                  </label>
                  <input
                    type="text"
                    className="pred-input"
                    placeholder="Enter your full name"
                    value={formData.fullName}
                    onChange={(e) => handleChange('fullName', e.target.value)}
                  />
                </div>

                <div className="pred-row">
                  <label className="pred-label">
                    <span className="pred-label-icon">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                    </span>
                    Age
                  </label>
                  <div className="pred-field-group">
                    <input
                      type="number"
                      min={1}
                      max={120}
                      className="pred-input"
                      placeholder="Enter your age"
                      value={formData.age}
                      onChange={(e) => handleChange('age', e.target.value)}
                    />
                    <AgeRangeWarning age={Number(formData.age)} />
                  </div>
                </div>

                <div className="pred-row">
                  <label className="pred-label">
                    <span className="pred-label-icon">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                        <circle cx="10" cy="14" r="5" />
                        <path d="M19 5l-5.4 5.4" />
                        <path d="M15 5h4v4" />
                      </svg>
                    </span>
                    Gender
                  </label>
                  <select
                    className="pred-select"
                    value={formData.gender}
                    onChange={(e) => handleChange('gender', e.target.value)}
                  >
                    <option value="">Select your gender</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </select>
                </div>

                <div className="pred-row">
                  <label className="pred-label">
                    <span className="pred-label-icon">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                        <path d="M6 12v5c3 3 9 3 12 0v-5" />
                      </svg>
                    </span>
                    Academic Level
                  </label>
                  <select
                    className="pred-select"
                    value={formData.academicLevel}
                    onChange={(e) => handleChange('academicLevel', e.target.value)}
                  >
                    <option value="">Select your academic level</option>
                    <option value="High School">High School</option>
                    <option value="Undergraduate">Undergraduate</option>
                    <option value="Graduate">Graduate</option>
                  </select>
                </div>

                {error && <div role="alert" className="pred-error">{error}</div>}
              </div>
            )}

            {/* STEP 2 FORM */}
            {step === 2 && (
              <div className="pred-form">
                <div className="pred-row">
                  <label className="pred-label">
                    <span className="pred-label-icon">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                    </span>
                    Average Daily Usage
                  </label>
                  <div className="pred-field-group">
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      max={24}
                      className="pred-input"
                      placeholder="Enter daily usage hours"
                      value={formData.dailyUsageHours}
                      onChange={(e) => handleChange('dailyUsageHours', e.target.value)}
                    />
                    {usageHint && (
                      <span className={`pred-micro-hint ${usageHint.cls}`}>
                        • {usageHint.text}
                      </span>
                    )}
                  </div>
                </div>

                <div className="pred-row">
                  <label className="pred-label">
                    <span className="pred-label-icon">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                        <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                        <polygon points="10 8 15 10.5 10 13 10 8" />
                        <line x1="8" y1="21" x2="16" y2="21" />
                        <line x1="12" y1="17" x2="12" y2="21" />
                      </svg>
                    </span>
                    Most Used Platform
                  </label>
                  <select
                    className="pred-select"
                    value={formData.platform}
                    onChange={(e) => handleChange('platform', e.target.value)}
                  >
                    <option value="">Select a platform</option>
                    <option value="Instagram">Instagram</option>
                    <option value="TikTok">TikTok</option>
                    <option value="YouTube">YouTube</option>
                    <option value="Facebook">Facebook</option>
                    <option value="Twitter">Twitter / X</option>
                    <option value="Snapchat">Snapchat</option>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="KakaoTalk">KakaoTalk</option>
                    <option value="LINE">LINE</option>
                    <option value="LinkedIn">LinkedIn</option>
                    <option value="VKontakte">VKontakte</option>
                    <option value="WeChat">WeChat</option>
                  </select>
                </div>

                {/* Sleep Hours + Bedtime Scroll Habit Selector */}
                <div className="pred-row top-align">
                  <label className="pred-label">
                    <span className="pred-label-icon">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                        <path d="M2 4v16" />
                        <path d="M2 8h18a2 2 0 0 1 2 2v10" />
                        <path d="M2 17h20" />
                        <path d="M6 8v9" />
                      </svg>
                    </span>
                    Sleep Hours Per Night
                  </label>
                  <div className="pred-field-group">
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      max={24}
                      className="pred-input"
                      placeholder="Enter sleep hours"
                      value={formData.sleepHours}
                      onChange={(e) => handleChange('sleepHours', e.target.value)}
                    />
                    {sleepHint && (
                      <span className={`pred-micro-hint ${sleepHint.cls}`}>
                        • {sleepHint.text}
                      </span>
                    )}
                    <span className="pred-disclaimer">Optional bedtime check-in · excluded from the prediction</span>
                    <div className="pred-habit-pills">
                      {BEDTIME_HABITS.map((habit) => (
                        <button
                          key={habit}
                          type="button"
                          className={`pred-habit-btn ${
                            formData.bedtimeHabit === habit ? 'selected' : ''
                          }`}
                          onClick={() => handleChange('bedtimeHabit', habit)}
                        >
                          {habit}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <p className="pred-disclaimer">
                  Optional wellness check-in. Academic impact, well-being, and conflicts are excluded from the prediction.
                </p>
                <div className="pred-row">
                  <label className="pred-label">
                    <span className="pred-label-icon">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                        <path d="M6 12v5c3 3 9 3 12 0v-5" />
                      </svg>
                    </span>
                    Academic Performance Impact (optional)
                  </label>
                  <select
                    className="pred-select"
                    value={formData.academicImpact}
                    onChange={(e) => handleChange('academicImpact', e.target.value)}
                  >
                    <option value="">Does social media affect your academic performance?</option>
                    <option value="Yes">Yes, it negatively affects my studies</option>
                    <option value="No">No, my academic performance is unaffected</option>
                  </select>
                </div>

                {/* Mental Well-being Score + Interactive Mood Check-In */}
                <div className="pred-row top-align">
                  <label className="pred-label">
                    <span className="pred-label-icon">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                      </svg>
                    </span>
                    Mental Well-being Score (optional)
                  </label>
                  <div className="pred-field-group">
                    <div className="pred-mood-grid">
                      {MOOD_OPTIONS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          className={`pred-mood-btn ${
                            formData.moodState === m.id ? 'selected' : ''
                          }`}
                          onClick={() => handleSelectMood(m.id, m.score)}
                        >
                          {m.icon}
                          <span className="pred-mood-label">{m.id}</span>
                        </button>
                      ))}
                    </div>

                    <div className="pred-slider-wrap">
                      <input
                        type="range"
                        min={1}
                        max={10}
                        className="pred-slider"
                        value={formData.mentalScore || 5}
                        onChange={(e) => handleChange('mentalScore', e.target.value)}
                      />
                      <span className="pred-slider-badge">
                        {formData.mentalScore ? `${formData.mentalScore} / 10` : 'Rate 1 to 10'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pred-row">
                  <label className="pred-label">
                    <span className="pred-label-icon">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                    </span>
                    Conflicts Over Social Media (optional)
                  </label>
                  <select
                    className="pred-select"
                    value={formData.conflicts}
                    onChange={(e) => handleChange('conflicts', e.target.value)}
                  >
                    <option value="">How often do conflicts happen?</option>
                    <option value="0">0 — Never</option>
                    <option value="1">1 — Rarely</option>
                    <option value="2">2 — Occasionally</option>
                    <option value="3">3 — Sometimes</option>
                    <option value="4">4 — Frequently</option>
                    <option value="5">5 — Very Frequently</option>
                  </select>
                </div>

                {error && <div role="alert" className="pred-error">{error}</div>}
              </div>
            )}
          </div>

          {/* Bottom Navigation Buttons */}
          <div className="pred-actions">
            {step === 1 ? (
              <>
                <button type="button" className="pred-btn-back" onClick={() => navigate('/')}>
                  ← Back to Home
                </button>
                <button type="button" className="pred-btn-primary" onClick={handleContinue}>
                  Continue →
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="pred-btn-back"
                  disabled={submitting}
                  onClick={() => {
                    setStep(1);
                    setError('');
                  }}
                >
                  ← Back
                </button>

                <span className="pred-disclaimer">
                  ⓘ This tool is for educational purposes only.
                </span>

                <button type="button" className="pred-btn-primary" disabled={submitting} onClick={handleGetPrediction}>
                  {submitting ? 'Getting prediction…' : 'Get Prediction →'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
