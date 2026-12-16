import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import RewardOverlay from './components/RewardOverlay';

// One chunk per page: Monaco (problem page) and Recharts only download when a page that uses them opens.
const Home = lazy(() => import('./pages/Home'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Drill = lazy(() => import('./pages/Drill'));
const History = lazy(() => import('./pages/History'));
const ProblemPage = lazy(() => import('./pages/ProblemPage'));
const Trophies = lazy(() => import('./pages/Trophies'));

export default function App() {
  return (
    <>
    <RewardOverlay />
    <Suspense fallback={null}>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/drill" element={<Drill />} />
      <Route path="/history" element={<History />} />
      <Route path="/problem/:slug" element={<ProblemPage />} />
      <Route path="/trophies" element={<Trophies />} />
      <Route path="*" element={<div className="page-msg">Page not found. <a href="/">Home</a></div>} />
    </Routes>
    </Suspense>
    </>
  );
}
