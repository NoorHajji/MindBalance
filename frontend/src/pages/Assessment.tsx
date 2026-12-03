import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import ProgressBar from '../components/ProgressBar';

export default function Assessment() {
  return (
    <>
      <PageHeader title="Complete Your Assessment" description="Fill in the rest of your digital habits to get your prediction." />
      <ProgressBar step={2} />
      <Link to="/personal-info">Back</Link>
      <p><Link to="/prediction-result">Preview Prediction Result (Demo)</Link></p>
    </>
  );
}
