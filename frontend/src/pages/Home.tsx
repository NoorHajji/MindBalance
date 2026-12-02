import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';

export default function Home() {
  return (
    <>
      <PageHeader title="Home" description="Explore how students use social media and compare models that predict addiction-score categories." />
      <Link to="/personal-info">Enter Your Information</Link>
    </>
  );
}
