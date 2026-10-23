/**
 * Entry point.
 *
 * `StrictMode` is deliberately omitted. Its double-invocation of effects in
 * development creates and disposes the WebGL context twice, and - more
 * disruptively here - runs every procedural geometry builder twice, which
 * doubles an already significant startup cost for no diagnostic benefit in a
 * tree this imperative.
 */
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/globals.css'

const container = document.getElementById('root')
if (!container) throw new Error('Root container missing from index.html')

createRoot(container).render(<App />)
