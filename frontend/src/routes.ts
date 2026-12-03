import Home from './pages/Home';
import DatasetExplorer from './pages/DatasetExplorer';
import DataAnalysis from './pages/DataAnalysis';
import ModelTraining from './pages/ModelTraining';
import ModelEvaluation from './pages/ModelEvaluation';
import FeatureImportance from './pages/FeatureImportance';
import PersonalInfo from './pages/PersonalInfo';
import Assessment from './pages/Assessment';
import PredictionResult from './pages/PredictionResult';
import AboutUs from './pages/AboutUs';

type AppRoute = {
  path: string;
  label?: string;
  Page: typeof Home;
};

export const routes: AppRoute[] = [
  { path: '/', label: 'Home', Page: Home },
  { path: '/dataset', label: 'Explore Data', Page: DatasetExplorer },
  { path: '/analysis', Page: DataAnalysis },
  { path: '/training', Page: ModelTraining },
  { path: '/evaluation', label: 'Model Results', Page: ModelEvaluation },
  { path: '/feature-importance', Page: FeatureImportance },
  { path: '/personal-info', Page: PersonalInfo },
  { path: '/assessment', Page: Assessment },
  { path: '/prediction-result', label: 'Prediction', Page: PredictionResult },
  { path: '/about', label: 'About Us', Page: AboutUs },
];
