import { createRouter, createWebHistory } from 'vue-router'
import AppShell from '../layout/AppShell.vue'
import HubHome from '../layout/HubHome.vue'
import { coursesRoutes } from '../../modules/courses/routes'
import { budgetRoutes } from '../../modules/budget/routes'

const routes = [
  {
    path: '/',
    component: AppShell,
    children: [
      { path: '', name: 'HubHome', component: HubHome, meta: { module: 'hub' } },
      ...coursesRoutes,
      ...budgetRoutes,
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

export default router