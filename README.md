# MindBalance

MindBalance is a student project for exploring social media use data and assessing addiction risk with saved machine-learning pipelines. The assessment uses the approved **SVM Reduced** pipeline. Academic users can explore the saved Full and Reduced variants; the web API does not train models.

## Requirements

- Windows 10 or later
- Python supported by the pinned packages in `requirements.txt`
- Node.js and npm (use the version supported by Vite 7)
- Git

## Install and run on Windows PowerShell

From the repository root:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

If PowerShell blocks activation, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, or invoke `.\.venv\Scripts\python.exe` directly.

Start the Flask API in one PowerShell window:

```powershell
.\.venv\Scripts\Activate.ps1
python -m backend.app
```

The API listens at `http://localhost:5000/api`.

In another window, install and start the frontend:

```powershell
cd frontend
npm ci
npm run dev
```

Open the local address printed by Vite (normally `http://localhost:5173`). The frontend uses the live Flask API by default. Set `VITE_API_BASE_URL` in `frontend/.env.local` only when the API is hosted elsewhere; `VITE_USE_MOCK_API` should remain `false` for live predictions.

The Log in page supports account creation and sign-in. Accounts are stored in the ignored Flask `instance/users.sqlite3` file, and passwords are saved as one-way hashes. For a stable session key across backend restarts, set `MINDBALANCE_SECRET_KEY` in the backend environment before starting Flask. Set `MINDBALANCE_AUTH_DATABASE` to choose another local SQLite file path.

## Tests and production build

From the repository root, run backend tests using the project environment:

```powershell
.\.venv\Scripts\python.exe -m pytest
```

Run frontend checks and create a production bundle:

```powershell
cd frontend
npm run build
```

The build script runs TypeScript checking before Vite builds the frontend. Preview a built frontend with `npm run preview`.

## Project data and saved artifacts

The application selects and explores `data/raw/students_social_media_addiction.csv`; public CSV uploads are disabled. The original data is required and is not replaced by the application. Trained pipelines and evaluation outputs are checked into `backend/models/` and `results/`. Results requests read saved metrics, folds, holdout visualizations, and SVM Reduced permutation importance; they do not load or score model pipelines. The permutation values were produced from the existing fitted pipeline on the original holdout, which was previously examined, so they are a post-hoc explanation.

See [API_CONTRACT.md](docs/API_CONTRACT.md), [PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md), and [TEST_PLAN.md](docs/TEST_PLAN.md) for implementation details.

## Deploy to Render

`render.yaml` defines a Free Flask web service and a free Vite static site on the `main` branch. The API installs `requirements.txt`, serves through Gunicorn with one worker, checks `/api/health`, and generates its own session secret. The frontend runs `npm ci && npm run build`, publishes `frontend/dist`, uses the API URL supplied by Render, and disables mock mode. The frontend adds `/api` to the configured API origin if needed. A rewrite sends frontend routes to `index.html` for React Router.

To deploy, connect this GitHub repository to Render as a Blueprint and review that both services use the Free plan before creating them. After Render assigns the frontend URL, set `MINDBALANCE_CORS_ORIGINS` on the API service to that exact HTTPS origin (for example, `https://your-frontend.onrender.com`) and redeploy the API. This is a one-time step because the API's CORS policy is intentionally limited to the deployed frontend and local development origins.

Render generates `MINDBALANCE_SECRET_KEY` for the API and sets `MINDBALANCE_COOKIE_SECURE=true` plus `MINDBALANCE_SESSION_SAMESITE=None` for HTTPS sessions. Set `MINDBALANCE_CORS_ORIGINS` to the frontend origin after the first services are created. Render supplies the API origin as `VITE_API_BASE_URL` during the frontend build; `VITE_USE_MOCK_API=false` ensures requests use the real API. Locally, the CORS defaults still allow the documented localhost origins and the API client defaults to `http://localhost:5000/api`.

The Free API service can sleep after 15 minutes without traffic, so the first request may take about a minute to wake it. Its local filesystem is temporary; the bundled dataset, trained pipelines, and evaluation artifacts are restored from Git on deploy, while locally created account records may disappear after a restart or spin-down. The application does not save personal assessment inputs.
