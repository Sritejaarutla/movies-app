import '@fontsource-variable/archivo/wdth.css';
import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Header } from './components/Header.jsx';
import { Browse } from './pages/Browse.jsx';
import { Film } from './pages/Film.jsx';
import { Home } from './pages/Home.jsx';
import { SignIn } from './pages/SignIn.jsx';
import { Watch } from './pages/Watch.jsx';
import { Watchlist } from './pages/Watchlist.jsx';
import { useMeQuery } from './store/api.js';
import { store } from './store/index.js';
import './styles.css';

function Members({ children }) {
  const { data: user, isLoading } = useMeQuery();
  const { pathname } = useLocation();
  if (isLoading) return null;
  return user ? children : <Navigate to="/sign-in" state={{ from: pathname }} replace />;
}

function App() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <>
      <Header />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/browse" element={<Browse />} />
          <Route path="/film/:slug" element={<Film />} />
          <Route path="/watch/:slug" element={<Members><Watch key={pathname} /></Members>} />
          <Route path="/watchlist" element={<Members><Watchlist /></Members>} />
          <Route path="/sign-in" element={<SignIn />} />
          <Route path="*" element={<div className="note"><p>That page does not exist.</p><Link className="btn" to="/">Go home</Link></div>} />
        </Routes>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}><BrowserRouter><App /></BrowserRouter></Provider>
  </StrictMode>,
);
