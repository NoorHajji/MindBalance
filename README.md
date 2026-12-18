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
