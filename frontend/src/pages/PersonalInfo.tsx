import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import ProgressBar from '../components/ProgressBar';

export default function PersonalInfo() {
  return (
    <>
      <PageHeader title="Tell Us About You" description="Enter your basic information to begin your assessment." />
      <ProgressBar step={1} />
      <Link to="/">Back to Home</Link>{' '}
      <Link to="/assessment">Continue</Link>
    </>
  );
}
