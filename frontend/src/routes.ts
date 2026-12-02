import Home from './pages/Home';
import DatasetExplorer from './pages/DatasetExplorer';
import DataAnalysis from './pages/DataAnalysis';
import ModelTraining from './pages/ModelTraining';
import ModelEvaluation from './pages/ModelEvaluation';
import FeatureImportance from './pages/FeatureImportance';
import Prediction from './pages/Prediction';

export const routes = [
  { path: '/', label: 'Home', Page: Home },
  { path: '/dataset', label: 'Dataset Explorer', Page: DatasetExplorer },
  { path: '/analysis', label: 'Data Analysis', Page: DataAnalysis },
  { path: '/training', label: 'Model Training', Page: ModelTraining },
  { path: '/evaluation', label: 'Model Evaluation', Page: ModelEvaluation },
  { path: '/feature-importance', label: 'Feature Importance', Page: FeatureImportance },
  { path: '/prediction', label: 'Prediction', Page: Prediction },
];
