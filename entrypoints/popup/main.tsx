import './style.css'
import { render } from 'solid-js/web'

import App from './App'

const root = document.getElementById('root')
if (!root) {
  throw new Error('root element not found')
}

document.documentElement.lang = browser.i18n.getUILanguage()

render(() => <App />, root)
