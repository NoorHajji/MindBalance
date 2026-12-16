# MindBalance project structure

```text
MindBalance/
├── backend/
│   ├── __init__.py, app.py, config.py, preprocessing.py
│   ├── models/                    SVM and XGBoost Joblib artifacts
│   ├── routes/
│   │   ├── __init__.py
│   │   └── model_routes.py, prediction_routes.py, dataset_routes.py, results_routes.py
│   ├── services/
│   │   ├── __init__.py
│   │   └── model_service.py, prediction_service.py, validation_service.py,
│   │       dataset_service.py, results_service.py
│   └── tests/
│       ├── __init__.py
│       └── test_models.py, test_prediction.py, test_dataset.py, test_results.py
├── frontend/
│   ├── .env.example, index.html, package.json, package-lock.json, tsconfig.json
│   ├── public/images/
│   ├── scripts/build-analysis.py
│   └── src/
│       ├── assets/, components/, context/, data/, pages/
│       ├── services/              api.ts and four domain API services
│       ├── types/                 prediction.ts and api.ts
│       ├── mocks/
│       └── App.tsx, index.css, main.tsx, routes.ts, vite-env.d.ts
├── data/
│   ├── raw/students_social_media_addiction.csv
│   └── uploads/
├── notebooks/
│   ├── 01_data_exploration.ipynb
│   ├── 02_data_preprocessing.ipynb
│   ├── 03_random_forest.ipynb
│   ├── 03_svm_model.ipynb
│   ├── 04_naive_bayes.ipynb
│   ├── 06_xgboost.ipynb
│   ├── 08_model_comparison.ipynb
│   ├── EDA.ipynb
│   └── models/                   decision_tree.ipynb, logistic_regression.ipynb
├── results/
│   ├── comparison/, figures/
│   ├── baseline_results.csv, decision_tree_results.csv, xgboost_cv_results.csv
│   ├── *_metrics.json
│   └── *.joblib                   Naive Bayes and Random Forest artifacts
├── docs/
│   └── API_CONTRACT.md, PROJECT_STRUCTURE.md, TEAM_RESPONSIBILITIES.md, TEST_PLAN.md
└── .gitignore, README.md, requirements.txt, package-lock.json
```

## Planned architecture

The Flask application factory in `backend/app.py` will register model, prediction, dataset, and results Blueprints. The app will own the health endpoint. Route modules will parse requests and return HTTP responses. Service modules will handle model loading, validation, prediction, dataset access, and evaluation retrieval. The frontend service and type files are placeholders for connecting the existing views when the contract is approved.

Store local configuration in ignored environment files. Values prefixed with `VITE_` are public browser configuration. Keep secrets in server-side environment variables or ignored local secret files. Uploads are local to `data/uploads/` and should stay out of Git. The original CSV defines the training source, and saved evaluation records belong to the dataset and split actually used.

## Naming and placement decisions for team review

- SVM and XGBoost artifacts live in `backend/models/`. Naive Bayes and Random Forest artifacts live in `results/`. Agree on a registry or a standard location before wiring the API.
- Notebook numbering contains two `03` files, and the Decision Tree notebook is nested under `notebooks/models/`. `EDA.ipynb` also coexists with `01_data_exploration.ipynb`. Agree on a naming convention if the team decides to reorganize.
- The repository contains a root lockfile and a frontend lockfile. Confirm which lockfile owns frontend dependency installation.
- The existing `prediction.ts` holds frontend prediction types. Decide how it will reference the approved API types when integration begins.
- The proposed identifiers and result fields are in [API_CONTRACT.md](API_CONTRACT.md). The current metrics are stored in model-specific files and schemas that the results service will need to map.
