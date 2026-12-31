import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './i18n'; // Initialize i18n
import App from './App.jsx'
import { installChunkReload } from '@okjt/ui'
import { reportErrors } from './utils/errorReports'

// A deploy replaces every hashed asset, so a tab left open from before it
// asks for files that no longer exist. Reload once into the new build (the
// OKJT kit's handler: Vite's preload error, and a failed lazy import however
// the browser words it, with a time window so a missing file can't loop).
installChunkReload()

// Errors go to our own server for 7 days (utils/errorReports.js).
reportErrors()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
