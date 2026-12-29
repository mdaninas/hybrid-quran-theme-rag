import "@fontsource-variable/geist";
import "@fontsource/amiri-quran";
import { createRoot } from 'react-dom/client'
import "./App.css"
import App from './App.jsx'
import ErrorBoundary from "./components/ErrorBoundary"

createRoot(document.getElementById('root')).render(
    <ErrorBoundary message="Halaman belum berhasil ditampilkan. Riwayat Anda tidak dihapus.">
        <App />
    </ErrorBoundary>
)
