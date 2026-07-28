import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Root from './Root'

import './styles/tokens.css'
import './styles/base.css'
import './styles/layout.css'
import './styles/board.css'
import './styles/overlays.css'
import './styles/landing.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

createRoot(root).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
