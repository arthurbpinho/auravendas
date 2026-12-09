import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
// Os CSS globais vêm antes do App: assim os estilos de cada tela (src/ux/*.css,
// importados pelas páginas) entram depois no pacote e prevalecem sobre os globais.
import './index.css'
import './vendas.css'
import './simulacoes.css'
import App from './App'

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>
)
