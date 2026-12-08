<template>
  <div class="budget-page">
    <div class="section-header">
      <h1>Évolution M-1</h1>
      <p>Comparatif de tes dépenses et de ton épargne d'un mois à l'autre</p>
    </div>

    <div v-if="loading" class="card center-box">Chargement...</div>

    <div v-else-if="monthSummaries.length === 0" class="card center-box">
      Aucun mois enregistré pour le moment.
    </div>

    <div v-else class="history-list">
      <div v-for="m in monthSummaries" :key="m.id" class="card month-card">
        <div class="month-head">
          <strong>{{ formatMonthLabel(m.month) }}</strong>
          <span
            class="savings-pill"
            :class="m.actualSavings >= 0 ? 'pill-pos' : 'pill-neg'"
          >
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
              {{ m.expenseDelta === null ? '—' : `${m.expenseDelta > 0 ? '+' : ''}${formatEuro(m.expenseDelta)}` }}
            </strong>
          </div>
        </div>

        <p v-if="m.notes" class="month-notes">📝 {{ m.notes }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useBudget } from '../composables/useBudget'

const { allHistory, loading, loadHistory, formatEuro, formatMonthLabel } = useBudget()

const monthSummaries = computed(() => {
  const list = allHistory.value.map((m) => {
    let actualIncome = 0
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

.section-header h1 {
  font-size: 1.25rem;
  font-weight: 800;
}

.section-header p {
  font-size: 0.82rem;
  color: var(--text-light);
  margin-top: 2px;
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