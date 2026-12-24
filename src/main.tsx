import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {installViewportGuard} from './native/viewport';

installViewportGuard();

createRoot(document.getElementById('root')!).render(<App />);
