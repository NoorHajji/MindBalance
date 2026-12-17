import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';

export default function ModelTraining() {
  return <main style={{ maxWidth: 1000, margin: '0 auto', padding: '1.5rem' }}>
    <PageHeader title="Saved Model Explorer" description="Inspect and compare the ten existing trained model pipelines. This application does not train or tune models at runtime." />
    <p>Academic users can select any saved model and Full or Reduced feature set in the model results page.</p>
    <p><Link to="/evaluation">Open Model Results →</Link></p>
    <p><Link to="/feature-importance">Explore Feature Importance →</Link></p>
  </main>;
}
