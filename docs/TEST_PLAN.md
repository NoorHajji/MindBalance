# Test plan and verification

Run backend tests from the repository root with the project virtual environment:

```powershell
.\.venv\Scripts\python.exe -m pytest
```

Run the frontend TypeScript check and production build from `frontend/`:

```powershell
npm run build
```

## Backend coverage

- Health and inventory endpoints; all five model families and ten Full/Reduced saved variants.
- Real prediction for available saved pipelines, class order, probabilities, invalid inputs, and configured ranges.
- Original dataset identity and EDA statistics; HTTP 410 for public CSV upload; legacy internal import validation, unique IDs, size limits, and cleanup behavior.
- Results loaded from saved artifacts only. A guard prevents results requests from loading or scoring estimators, fitting pipelines, or running cross-validation.
- Saved CV values, complete five-fold summaries, best parameters, holdout confusion matrices and ROC curves, and SVM Reduced permutation importance with uncertainty.

## Frontend acceptance checks

- Run with the live API (`VITE_USE_MOCK_API=false`) and verify a real SVM Reduced prediction.
- Explore the selected original dataset and its EDA statistics.
- Compare CV and holdout metrics for Full and Reduced variants; derived fold summaries use population SD (`ddof=0`) and are labeled.
- Inspect saved model variants, confusion matrix, ROC, and Feature Importance; SVM Reduced permutation importance states that its holdout was previously examined.
- Check page loading, error, empty, and retry states. Public CSV upload controls are not exposed.
