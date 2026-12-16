import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { READ_ONLY } from './readOnly';
import { ReadOnlyTutorProvider, TutorProvider } from './tutor/TutorContext';
import './styles.css';
import './dashboard.css';

// A view-only share link never starts the tutor: no event stream, no microphone, no messages.
const Tutor = READ_ONLY ? ReadOnlyTutorProvider : TutorProvider;

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Tutor>
        <App />
      </Tutor>
    </BrowserRouter>
  </React.StrictMode>,
);
