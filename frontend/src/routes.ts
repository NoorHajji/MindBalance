import Home from './pages/Home';
import DatasetExplorer from './pages/DatasetExplorer';
import DataAnalysis from './pages/DataAnalysis';
import ModelTraining from './pages/ModelTraining';
import ModelEvaluation from './pages/ModelEvaluation';
import FeatureImportance from './pages/FeatureImportance';
import Prediction from './pages/Prediction';
import PredictionResult from './pages/PredictionResult';
import PredictionAnalysisPage from './pages/PredictionAnalysisPage';
import AboutUs from './pages/AboutUs';
import Login from './pages/Login';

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
  { path: '/prediction', label: 'Prediction', Page: Prediction },
  { path: '/personal-info', Page: Prediction },
  { path: '/prediction-result', Page: PredictionResult },
  { path: '/prediction-analysis', Page: PredictionAnalysisPage },
  { path: '/about', label: 'About Us', Page: AboutUs },
  { path: '/login', label: 'Log in', Page: Login },
];
