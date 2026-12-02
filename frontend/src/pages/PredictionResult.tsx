import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';

export default function PredictionResult() {
  return (
    <>
      <PageHeader title="Your Prediction Result" description="Results will appear here after a successful prediction." />
      <Link to="/personal-info">Try Again</Link>
    </>
  );
}
