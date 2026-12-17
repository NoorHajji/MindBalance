# Test plan and verification commands

## Backend

Run from the repository root with the project's Windows virtual environment:

```powershell
.\.venv\Scripts\python.exe -m pytest
```

Tests cover health and the ten registered model variants; prediction validation and outputs; original dataset and EDA; upload route absence; comparison summaries; saved-model confusion/ROC/importance; and a guard that results comparison requests do not call `Pipeline.fit`.

CV values are sourced from saved metrics or five unique optimized folds. Derived standard deviations use population SD (`ddof=0`). The test suite must not train/retrain artifacts or rewrite notebook outputs.

## Frontend

From `frontend/`, run `npm run build`. The script runs `tsc --noEmit` and then the Vite production build. For a live integration check, start `python -m backend.app` from the repository root and the frontend with `npm run dev`; use the default SVM Reduced assessment, model results, dataset exploration, and feature-importance page.

## Manual acceptance checks

- `/api/models` lists five model families and all ten available feature-set variants.
- Submit a valid Reduced prediction; the response identifies `svm` and `reduced` and returns a class and probabilities.
- The assessment form ranges match `backend/preprocessing.py`.
- Results comparison clearly distinguishes five-fold CV means/SDs from holdout metrics. Missing metrics remain unavailable.
- SVM Reduced importance is labeled post-hoc on the previously examined original holdout.
- Model Results lets academic users inspect saved model variants; the assessment itself continues to use SVM Reduced.
- Dataset Explore selects the supplied original dataset; no upload endpoint or control is available.
