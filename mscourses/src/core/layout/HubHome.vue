<template>
  <div class="hub-home">
    <div class="hub-header">
      <h1>Bienvenue sur MSHub</h1>
      <p>Choisis un module pour commencer</p>
    </div>

    <div class="modules-grid">
      <router-link to="/courses/draft" class="module-card">
        <div class="module-icon courses-icon">
          <ShoppingCart :size="24" />
        </div>
        <div class="module-info">
          <div class="module-top">
            <h2>MSCourses</h2>
            <span v-if="draftCount !== null" class="badge badge-primary">
              {{ draftCount === 0 ? 'Brouillon vide' : `${draftCount} en brouillon` }}
            </span>
          </div>
          <p>Listes de courses, rayons, stock & recettes</p>
        </div>
        <ChevronRight :size="20" class="chevron" />
      </router-link>

      <router-link to="/budget/dashboard" class="module-card">
        <div class="module-icon budget-icon">
          <Wallet :size="24" />
        </div>
        <div class="module-info">
          <div class="module-top">
            <h2>MSBudget</h2>
            <span
              v-if="budgetLoaded"
              class="badge"
              :class="
                !currentMonthData
                  ? 'badge-muted'
                  : totals.actualSavings >= 0
                    ? 'badge-success'
                    : 'badge-danger'
              "
            >
              {{
                !currentMonthData
                  ? 'Mois à init.'
                  : `${totals.actualSavings >= 0 ? '+' : ''}${formatEuro(totals.actualSavings)}`
              }}
            </span>
          </div>
          <p>Prévisionnel mensuel ({{ activeProfileLabel }}) & suivi M-1</p>
        </div>
        <ChevronRight :size="20" class="chevron" />
      </router-link>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ShoppingCart, Wallet, ChevronRight } from 'lucide-vue-next'
import { supabase } from '../supabase'
import { useBudget } from '../../modules/budget/composables/useBudget'

const {
  BUDGET_PROFILES,
  activeProfile,
  currentMonthKey,
  currentMonthData,
  totals,
  loadMonth,
  formatEuro,
} = useBudget()

const draftCount = ref(null)
const budgetLoaded = ref(false)

const activeProfileLabel = computed(
  () => BUDGET_PROFILES.find((p) => p.id === activeProfile.value)?.label || activeProfile.value
)

onMounted(async () => {
  const [{ count }] = await Promise.all([
    supabase.from('draft_list').select('*', { count: 'exact', head: true }),
    loadMonth(currentMonthKey.value),
  ])
  draftCount.value = count ?? 0
  budgetLoaded.value = true
})
</script>

<style scoped>
.hub-home {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding-top: 8px;
}

.hub-header h1 {
  font-size: 1.35rem;
  font-weight: 800;
  color: var(--text-main);
}

.hub-header p {
  font-size: 0.88rem;
  color: var(--text-light);
  margin-top: 4px;
}

.modules-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.module-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
  border-radius: 16px;
  background-color: var(--card-bg);
  border: 1px solid var(--border-color);
  box-shadow: var(--shadow);
  transition: transform 0.15s ease, border-color 0.15s ease;
}

.module-card:hover {
  transform: translateY(-2px);
  border-color: var(--primary);
}

.module-icon {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.courses-icon {
  background-color: var(--primary-soft);
  color: var(--primary);
}

.budget-icon {
  background-color: rgba(16, 185, 129, 0.14);
  color: var(--success);
}

.module-info {
  flex: 1;
  min-width: 0;
}

.module-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.module-info h2 {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--text-main);
}

.module-info p {
  font-size: 0.8rem;
  color: var(--text-light);
  margin-top: 3px;
}

.badge {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  white-space: nowrap;
}

.badge-primary {
  background-color: var(--primary-soft);
  color: var(--primary);
}

.badge-success {
  background-color: rgba(16, 185, 129, 0.14);
  color: var(--success);
}

.badge-danger {
  background-color: rgba(239, 68, 68, 0.14);
  color: var(--danger);
}

.badge-muted {
  background-color: var(--input-bg);
  color: var(--text-light);
}

.chevron {
  color: var(--text-light);
  flex-shrink: 0;
}
</style>