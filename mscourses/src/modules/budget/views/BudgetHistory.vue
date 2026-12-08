<template>
  <div class="budget-page">
    <div class="profile-switcher">
      <button
        v-for="p in BUDGET_PROFILES"
        :key="p.id"
        type="button"
        class="profile-btn"
        :class="{ active: activeProfile === p.id }"
        @click="handleProfileChange(p.id)"
      >
        {{ p.label }}
      </button>
    </div>

    <div class="section-header">
      <h1>Évolution M-1</h1>
      <p>Comparatif global ou suivi détaillé par catégorie</p>
    </div>

    <!-- Filtre par catégorie -->
    <select v-model="selectedCategoryId" class="filter-select">
      <option value="all">Vue globale (tous les postes)</option>
      <option v-for="cat in availableCategories" :key="cat.id" :value="cat.id">
        {{ cat.name }}
      </option>
    </select>

    <div v-if="loading" class="card center-box">Chargement...</div>

    <div v-else-if="monthSummaries.length === 0" class="card center-box">
      Aucun mois enregistré pour ce profil.
    </div>

    <!-- Mode Vue Globale -->
    <div v-else-if="selectedCategoryId === 'all'" class="history-list">
      <div v-for="m in monthSummaries" :key="m.id" class="card month-card">
        <div class="month-head">
          <strong>{{ formatMonthLabel(m.month) }}</strong>
          <span class="savings-pill" :class="m.actualSavings >= 0 ? 'pill-pos' : 'pill-neg'">
            {{ m.actualSavings >= 0 ? '+' : '' }}{{ formatEuro(m.actualSavings) }}
          </span>
        </div>

        <div class="stats-row">
          <div>
            <span class="lbl">Revenus</span>
            <strong>{{ formatEuro(m.actualIncome) }}</strong>
          </div>
          <div>
            <span class="lbl">Dépenses</span>
            <strong>{{ formatEuro(m.actualExpense) }}</strong>
          </div>
          <div>
            <span class="lbl">vs M-1</span>
            <strong :class="m.expenseDelta > 0 ? 'text-danger' : 'text-success'">
              {{
                m.expenseDelta === null
                  ? '—'
                  : `${m.expenseDelta > 0 ? '+' : ''}${formatEuro(m.expenseDelta)}`
              }}
            </strong>
          </div>
        </div>

        <p v-if="m.notes" class="month-notes">📝 {{ m.notes }}</p>
      </div>
    </div>

    <!-- Mode Suivi par Catégorie -->
    <template v-else>
      <div v-if="categoryHistory.items.length === 0" class="card center-box">
        Aucune donnée pour cette catégorie.
      </div>
      <template v-else>
        <div class="card cat-summary">
          <div>
            <span class="lbl">Moyenne / mois</span>
            <strong>{{ formatEuro(categoryHistory.avg) }}</strong>
          </div>
          <div>
            <span class="lbl">Min</span>
            <strong>{{ formatEuro(categoryHistory.min) }}</strong>
          </div>
          <div>
            <span class="lbl">Max</span>
            <strong>{{ formatEuro(categoryHistory.max) }}</strong>
          </div>
        </div>

        <div class="history-list">
          <div v-for="item in categoryHistory.items" :key="item.month" class="card month-card">
            <div class="month-head">
              <strong>{{ formatMonthLabel(item.month) }}</strong>
              <strong>{{ formatEuro(item.actual) }}</strong>
            </div>

            <div class="progress-track">
              <div
                class="progress-fill"
                :class="item.actual > item.planned ? 'bar-danger' : 'bar-primary'"
                :style="{ width: item.percent + '%' }"
              />
            </div>

            <div class="cat-foot">
              <span>Prévu : {{ formatEuro(item.planned) }}</span>
              <span :class="item.actual > item.planned ? 'text-danger' : 'text-success'">
                {{
                  item.actual > item.planned
                    ? `+${formatEuro(item.actual - item.planned)}`
                    : `-${formatEuro(item.planned - item.actual)}`
                }}
              </span>
            </div>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useBudget } from '../composables/useBudget'

const {
  BUDGET_PROFILES,
  activeProfile,
  setProfile,
  allHistory,
  loading,
  loadHistory,
  formatEuro,
  formatMonthLabel,
} = useBudget()

const selectedCategoryId = ref('all')

const handleProfileChange = async (profileId) => {
  selectedCategoryId.value = 'all'
  await setProfile(profileId)
}

const availableCategories = computed(() => {
  const map = new Map()
  for (const m of allHistory.value) {
    for (const e of m.entries || []) {
      if (e.category?.id && !map.has(e.category.id)) {
        map.set(e.category.id, e.category)
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name))
})

const monthSummaries = computed(() => {
  const list = allHistory.value.map((m) => {
    let actualIncome = Number(m.unexpected_income || 0)
    let actualExpense = 0
    for (const e of m.entries || []) {
      if (e.category?.type === 'income') actualIncome += Number(e.actual_amount || 0)
      else actualExpense += Number(e.actual_amount || 0)
    }
    return {
      id: m.id,
      month: m.month,
      notes: m.notes,
      actualIncome,
      actualExpense,
      actualSavings: actualIncome - actualExpense,
    }
  })

  return list.map((item, idx) => {
    const prev = list[idx + 1]
    return {
      ...item,
      expenseDelta: prev ? item.actualExpense - prev.actualExpense : null,
    }
  })
})

const categoryHistory = computed(() => {
  if (selectedCategoryId.value === 'all') return { items: [], avg: 0, min: 0, max: 0 }
  const raw = []
  for (const m of allHistory.value) {
    const entry = (m.entries || []).find((e) => e.category?.id === selectedCategoryId.value)
    if (entry) {
      raw.push({
        month: m.month,
        planned: Number(entry.planned_amount || 0),
        actual: Number(entry.actual_amount || 0),
      })
    }
  }
  if (raw.length === 0) return { items: [], avg: 0, min: 0, max: 0 }

  const actuals = raw.map((r) => r.actual)
  const maxVal = Math.max(...actuals, 1)
  const sum = actuals.reduce((a, b) => a + b, 0)

  return {
    avg: sum / raw.length,
    min: Math.min(...actuals),
    max: Math.max(...actuals),
    items: raw.map((r) => ({
      ...r,
      percent: Math.round((r.actual / maxVal) * 100),
    })),
  }
})

onMounted(() => {
  loadHistory()
})
</script>

<style scoped>
.budget-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.profile-switcher {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  padding: 4px;
  border-radius: 12px;
  background-color: var(--card-bg);
  border: 1px solid var(--border-color);
}

.profile-btn {
  padding: 8px 10px;
  border-radius: 9px;
  border: none;
  background: transparent;
  color: var(--text-light);
  font-weight: 700;
  font-size: 0.85rem;
  cursor: pointer;
}

.profile-btn.active {
  background-color: var(--primary);
  color: #ffffff;
}

.section-header h1 {
  font-size: 1.25rem;
  font-weight: 800;
}

.section-header p {
  font-size: 0.82rem;
  color: var(--text-light);
  margin-top: 2px;
}

.filter-select {
  width: 100%;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid var(--border-color);
  background-color: var(--card-bg);
  font-size: 0.9rem;
  font-weight: 600;
}

.card {
  background-color: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: 14px;
  padding: 14px;
  box-shadow: var(--shadow);
}

.center-box {
  text-align: center;
  color: var(--text-light);
}

.cat-summary {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.cat-summary > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.month-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.month-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.savings-pill {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 700;
}

.pill-pos {
  background-color: rgba(16, 185, 129, 0.14);
  color: var(--success);
}

.pill-neg {
  background-color: rgba(239, 68, 68, 0.14);
  color: var(--danger);
}

.stats-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.stats-row > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.lbl {
  font-size: 0.72rem;
  color: var(--text-light);
}

.progress-track {
  height: 7px;
  border-radius: 999px;
  background-color: var(--input-bg);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 999px;
}

.bar-primary {
  background-color: var(--primary);
}
.bar-danger {
  background-color: var(--danger);
}

.cat-foot {
  display: flex;
  justify-content: space-between;
  font-size: 0.76rem;
  color: var(--text-light);
  font-weight: 600;
}

.text-success {
  color: var(--success);
}
.text-danger {
  color: var(--danger);
}

.month-notes {
  font-size: 0.8rem;
  color: var(--text-light);
  padding-top: 6px;
  border-top: 1px solid var(--border-color);
}
</style>