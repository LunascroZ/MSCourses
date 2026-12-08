import DraftList from './views/DraftList.vue'
import ShoppingList from './views/ShoppingList.vue'
import Stock from './views/Stock.vue'
import History from './views/History.vue'
import BonusInsights from './views/BonusInsights.vue'

export const coursesRoutes = [
  {
    path: 'courses',
    redirect: '/courses/draft',
    meta: { module: 'courses' },
    children: [
      { path: 'draft', name: 'CoursesDraft', component: DraftList, meta: { module: 'courses' } },
      { path: 'shopping', name: 'CoursesShopping', component: ShoppingList, meta: { module: 'courses' } },
      { path: 'stock', name: 'CoursesStock', component: Stock, meta: { module: 'courses' } },
      { path: 'history', name: 'CoursesHistory', component: History, meta: { module: 'courses' } },
      { path: 'bonus', name: 'CoursesBonus', component: BonusInsights, meta: { module: 'courses' } },
    ],
  },
]