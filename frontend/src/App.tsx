import { Link, Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import PageHeader from './components/PageHeader';
import { routes } from './routes';

export default function App() {
  return (
    <>
      <Navbar />
      <main>
        <Routes>
          <Route path="/prediction" element={<Navigate to="/prediction-result" replace />} />
          {routes.map(({ path, Page }) => (
            <Route key={path} path={path} element={<Page />} />
          ))}
          <Route path="*" element={
            <>
              <PageHeader title="Page not found" />
              <Link to="/">Back to home</Link>
            </>
          } />
        </Routes>
      </main>
    </>
  );
}
