# MindBalance project structure

```text
MindBalance/
├── backend/
│   ├── app.py, config.py, preprocessing.py
│   ├── models/                         SVM, Decision Tree, XGBoost pipelines
│   ├── routes/                         health/model, prediction, dataset, results APIs
│   ├── services/                       model registry, validation, prediction, EDA, results
│   └── tests/                           API and service tests
├── data/raw/                            original project CSV (selected by the app)
├── frontend/
│   ├── package.json, package-lock.json, .env.example
│   └── src/                              pages, API clients, types and mock fixtures
├── notebooks/                            original EDA, preprocessing, training and comparison work
│   ├── decision_tree.ipynb, logistic_regression.ipynb
│   └── other model and analysis notebooks
├── results/
│   ├── comparison/                       saved CV/fold results and model selection record
│   ├── figures/                          saved evaluation plots
│   ├── *_metrics.json, *_results.csv     saved evaluation data
│   └── *.joblib                          Naive Bayes and Random Forest pipelines
├── docs/                                 API contract, structure, team and test notes
├── requirements.txt
└── README.md
```

The application reads the checked-in original dataset and does not expose upload functionality. The registry discovers saved pipelines across `backend/models/` and `results/`. Results APIs read stored evaluation metrics and folds; holdout visualizations and SVM Reduced permutation importance are calculated by inference against existing fitted pipelines. No request trains a model or runs cross-validation.

Use `requirements.txt` for Python dependencies and `frontend/package-lock.json` with `npm ci` for the frontend. The root `package-lock.json` is not the frontend dependency lockfile.
