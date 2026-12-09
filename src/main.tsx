import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
// Đăng ký plugin native vào window.Capacitor.Plugins (code app chỉ đọc từ đó; trên web không làm gì)
import '@capacitor/app';
import '@capacitor/filesystem';
import '@capacitor/share';
import '@capgo/capacitor-nfc';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
