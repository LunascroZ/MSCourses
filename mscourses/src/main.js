import { createApp } from 'vue'
import App from './App.vue'
import router from './core/router/index.js'
import './style.css'

createApp(App).use(router).mount('#app')