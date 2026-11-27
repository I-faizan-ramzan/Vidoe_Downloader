import React from 'react';
import { createRoot } from 'react-dom/client';
import App from '../../src/components/App';
import '../../src/style.css';
import '../../src/candidate.css';
createRoot(document.getElementById('app')!).render(<React.StrictMode><App /></React.StrictMode>);
