import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
// @ts-ignore
import './DatasetExplorer.css';

interface StudentRecord {
  id: number;
  age: number;
  gender: string;
  academicLevel: string;
  dailyUsage: number;
  platform: string;
  sleepHours: number;
  academicImpact: 'Yes' | 'No';
  mentalScore: number;
  conflicts: number;
}

const DATASET_STATS = [
  { label: 'Total Student Records', value: '705', icon: 'users' },
  { label: 'Behavioral Features', value: '13', icon: 'layers' },
  { label: 'Avg. Daily Usage', value: '4.9 hrs', icon: 'clock' },
  { label: 'Avg. Sleep Duration', value: '6.8 hrs', icon: 'moon' },
];

const PLATFORM_SHARES = [
  { name: 'Instagram', percent: 35 },
  { name: 'TikTok', percent: 26 },
  { name: 'YouTube', percent: 16 },
  { name: 'Snapchat', percent: 11 },
  { name: 'WhatsApp', percent: 7 },
  { name: 'Twitter / X', percent: 5 },
];

const SAMPLE_ROWS: StudentRecord[] = [
  { id: 1, age: 19, gender: 'Female', academicLevel: 'Undergraduate', dailyUsage: 5.2, platform: 'Instagram', sleepHours: 6.5, academicImpact: 'Yes', mentalScore: 6, conflicts: 3 },
  { id: 2, age: 21, gender: 'Male', academicLevel: 'Undergraduate', dailyUsage: 2.1, platform: 'YouTube', sleepHours: 7.5, academicImpact: 'No', mentalScore: 8, conflicts: 0 },
  { id: 3, age: 20, gender: 'Female', academicLevel: 'Undergraduate', dailyUsage: 6.0, platform: 'TikTok', sleepHours: 5.0, academicImpact: 'Yes', mentalScore: 5, conflicts: 4 },
  { id: 4, age: 18, gender: 'Male', academicLevel: 'High School', dailyUsage: 3.0, platform: 'YouTube', sleepHours: 7.0, academicImpact: 'No', mentalScore: 7, conflicts: 1 },
  { id: 5, age: 22, gender: 'Male', academicLevel: 'Graduate', dailyUsage: 4.5, platform: 'Instagram', sleepHours: 6.0, academicImpact: 'Yes', mentalScore: 6, conflicts: 2 },
  { id: 6, age: 19, gender: 'Female', academicLevel: 'Undergraduate', dailyUsage: 7.2, platform: 'TikTok', sleepHours: 4.5, academicImpact: 'Yes', mentalScore: 4, conflicts: 5 },
  { id: 7, age: 23, gender: 'Male', academicLevel: 'Graduate', dailyUsage: 1.5, platform: 'WhatsApp', sleepHours: 8.0, academicImpact: 'No', mentalScore: 9, conflicts: 0 },
  { id: 8, age: 20, gender: 'Female', academicLevel: 'Undergraduate', dailyUsage: 4.8, platform: 'Snapchat', sleepHours: 6.2, academicImpact: 'Yes', mentalScore: 6, conflicts: 2 },
];

const PLATFORMS_FILTER = ['All', 'Instagram', 'TikTok', 'YouTube', 'Snapchat', 'WhatsApp'];

export default function DatasetExplorer() {
  const navigate = useNavigate();
  const [selectedPlatform, setSelectedPlatform] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const filteredRows = SAMPLE_ROWS.filter((row) => {
    const matchesPlatform = selectedPlatform === 'All' || row.platform === selectedPlatform;
    const query = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !query ||
      row.gender.toLowerCase().includes(query) ||
      row.academicLevel.toLowerCase().includes(query) ||
      row.platform.toLowerCase().includes(query) ||
      row.academicImpact.toLowerCase().includes(query) ||
      String(row.age).includes(query);
    return matchesPlatform && matchesSearch;
  });

  return (
    <div className="eda-wrapper">
      <div className="eda-card">
        {/* Header */}
        <div className="eda-header">
          <div className="eda-header-text">
            <span className="eda-badge">Exploratory Data Analysis</span>
            <h1 className="eda-title">
              Explore Student <span>Dataset</span>
            </h1>
            <p className="eda-subtitle">
              A structured look into the behavioral survey dataset used to train MindBalance,
              highlighting screen-time patterns, sleep duration, and academic impact across students.
            </p>
          </div>

          <div className="eda-dataset-pill">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
              <ellipse cx="12" cy="5" rx="9" ry="3" />
              <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
              <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
            </svg>
            Students_Social_Media_Addiction.csv
          </div>
        </div>

        {/* 4 Summary KPIs */}
        <div className="eda-kpis">
          {DATASET_STATS.map((stat) => (
            <div key={stat.label} className="eda-kpi-card">
              <div className="eda-kpi-icon">
                {stat.icon === 'users' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                )}
                {stat.icon === 'layers' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <polygon points="12 2 2 7 12 12 22 7 12 2" />
                    <polyline points="2 17 12 22 22 17" />
                    <polyline points="2 12 12 17 22 12" />
                  </svg>
                )}
                {stat.icon === 'clock' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                )}
                {stat.icon === 'moon' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                  </svg>
                )}
              </div>
              <div className="eda-kpi-info">
                <span className="eda-kpi-value">{stat.value}</span>
                <span className="eda-kpi-label">{stat.label}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Middle Section: Platform Distribution + Key Takeaways */}
        <div className="eda-mid-grid">
          <div className="eda-panel">
            <div>
              <h3 className="eda-panel-title">
                Most Used Platforms
                <span className="eda-panel-sub">Share of Students</span>
              </h3>
            </div>

            <div className="eda-bars">
              {PLATFORM_SHARES.map((p) => (
                <div key={p.name} className="eda-bar-row">
                  <div className="eda-bar-meta">
                    <span>{p.name}</span>
                    <span>{p.percent}%</span>
                  </div>
                  <div className="eda-bar-track">
                    <div className="eda-bar-fill" style={{ width: `${p.percent * 2.4}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="eda-panel">
            <div>
              <h3 className="eda-panel-title">
                Key EDA Takeaways
                <span className="eda-panel-sub">Observed Patterns</span>
              </h3>
            </div>

            <div className="eda-insights-list">
              <div className="eda-insight-item">
                <span className="eda-insight-dot">1</span>
                <p className="eda-insight-text">
                  <strong>Screen Time vs. Sleep:</strong> Students exceeding 5 hours of daily social
                  media usage show noticeably shorter sleep duration (often under 6 hours).
                </p>
              </div>

              <div className="eda-insight-item">
                <span className="eda-insight-dot">2</span>
                <p className="eda-insight-text">
                  <strong>Academic Disruption:</strong> Short-form video platforms (TikTok and
                  Instagram) correlate with higher self-reported academic performance impact.
                </p>
              </div>

              <div className="eda-insight-item">
                <span className="eda-insight-dot">3</span>
                <p className="eda-insight-text">
                  <strong>Mental Well-Being Score:</strong> Balanced daily usage (&le;3h) and
                  consistent 7–8h sleep align with higher mental well-being scores (8–9/10).
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Sample Data Preview Table */}
        <div className="eda-table-section">
          <div className="eda-table-toolbar">
            <div>
              <h3 className="eda-panel-title" style={{ marginBottom: 0 }}>
                Sample Dataset Records
              </h3>
              <span className="eda-panel-sub">Filter by platform or search student attributes</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search gender, level, age..."
                style={{
                  padding: '0.42rem 0.9rem',
                  borderRadius: '999px',
                  border: '1.5px solid #e2e0ed',
                  background: '#ffffff',
                  fontSize: '0.8rem',
                  color: '#1f1b38',
                  outline: 'none',
                }}
              />
              <div className="eda-filter-pills">
                {PLATFORMS_FILTER.map((platform) => (
                  <button
                    key={platform}
                    type="button"
                    className={`eda-filter-btn ${selectedPlatform === platform ? 'active' : ''}`}
                    onClick={() => setSelectedPlatform(platform)}
                  >
                    {platform}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="eda-table-wrap">
            <table className="eda-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Age</th>
                  <th>Gender</th>
                  <th>Academic Level</th>
                  <th>Daily Usage</th>
                  <th>Platform</th>
                  <th>Sleep / Night</th>
                  <th>Academic Impact</th>
                  <th>Mental Score</th>
                  <th>Conflicts</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={10} style={{ textAlign: 'center', color: '#64607d', padding: '1.25rem' }}>
                      No matching sample records found.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => (
                    <tr key={row.id}>
                      <td>#{row.id}</td>
                      <td>{row.age}</td>
                      <td>{row.gender}</td>
                      <td>{row.academicLevel}</td>
                      <td>{row.dailyUsage} hrs</td>
                      <td>
                        <strong>{row.platform}</strong>
                      </td>
                      <td>{row.sleepHours} hrs</td>
                      <td>
                        <span className={row.academicImpact === 'Yes' ? 'eda-badge-yes' : 'eda-badge-no'}>
                          {row.academicImpact}
                        </span>
                      </td>
                      <td>
                        <span className="eda-score-pill">{row.mentalScore} / 10</span>
                      </td>
                      <td>{row.conflicts} / 5</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="eda-footer">
          <span className="eda-note">
            ⓘ Summary metrics reflect exploratory analysis on the cleaned student survey dataset.
          </span>
          <button
            type="button"
            className="eda-cta"
            onClick={() => navigate('/evaluation')}
          >
            View Model Results →
          </button>
        </div>
      </div>
    </div>
  );
}