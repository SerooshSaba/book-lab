import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles/base.css';

function App() {
  return (
    <main>
      <h1>Hello, world!</h1>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
