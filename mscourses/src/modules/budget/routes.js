export const budgetRoutes = [
  {
    path: 'budget',
    redirect: '/budget/dashboard',
    meta: { module: 'budget' },
    children: [
      {
        path: 'dashboard',
        name: 'BudgetDashboard',
        component: () => import('./views/BudgetDashboard.vue'),
        meta: { module: 'budget' },
      },
      {
        path: 'history',
        name: 'BudgetHistory',
        component: () => import('./views/BudgetHistory.vue'),
        meta: { module: 'budget' },
      },
      {
        path: 'categories',
        name: 'BudgetCategories',
        component: () => import('./views/BudgetCategories.vue'),
        meta: { module: 'budget' },
      },
    ],
  },
]