import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { TutorProvider } from './tutor/TutorContext';
import './styles.css';
import './dashboard.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <TutorProvider>
        <App />
      </TutorProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
