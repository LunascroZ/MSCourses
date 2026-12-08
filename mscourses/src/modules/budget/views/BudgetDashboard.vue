<template>
  <div class="budget-page">
    <!-- Toast sauvegarde -->
    <Transition name="fade">
      <div v-if="saveStatus" class="save-toast">{{ saveStatus }}</div>
    </Transition>

    <!-- Sélecteur de profil -->
    <div class="profile-switcher">
      <button
        v-for="p in BUDGET_PROFILES"
        :key="p.id"
        type="button"
        class="profile-btn"
        :class="{ active: activeProfile === p.id }"
        @click="setProfile(p.id)"
      >
        {{ p.label }}
      </button>
    </div>

    <!-- Sélecteur de mois -->
    <div class="month-bar card">
      <button type="button" class="nav-btn" @click="shiftMonth(-1)">
        <ChevronLeft :size="20" />
      </button>
      <div class="month-title">{{ formatMonthLabel(currentMonthKey) }}</div>
      <button type="button" class="nav-btn" @click="shiftMonth(1)">
        <ChevronRight :size="20" />
      </button>
    </div>

    <div v-if="loading" class="card center-box">Chargement...</div>

    <!-- Mois non initialisé -->
    <div v-else-if="!currentMonthData" class="card init-box">
      <h2>Mois non initialisé</h2>
      <p>
        Génère le prévisionnel de {{ formatMonthLabel(currentMonthKey) }} à partir de tes
        {{ categories.length }} catégories actives.
      </p>

      <div v-if="categories.length === 0" class="warn-box">
        Commence par créer tes catégories dans l'onglet <strong>Catégories</strong>.
      </div>

      <template v-else>
        <label class="field-label">Solde en début de mois (€)</label>
        <input
          v-model.number="initBalance"
          type="number"
          step="0.01"
          class="input"
          placeholder="Ex: 1500"
        />
        <button type="button" class="btn-primary" @click="handleInitMonth">
          Initialiser {{ formatMonthLabel(currentMonthKey) }}
        </button>
      </template>
    </div>

    <!-- Dashboard du mois actif -->
    <template v-else>
      <div v-if="missingCategoriesCount > 0" class="card sync-banner">
        <span>
          {{ missingCategoriesCount }} nouvelle{{ missingCategoriesCount > 1 ? 's' : '' }}
          catégorie{{ missingCategoriesCount > 1 ? 's' : '' }} à ajouter à ce mois.
        </span>
        <button type="button" class="btn-sync" @click="handleSyncCategories">
          Synchroniser
        </button>
      </div>

      <!-- Cartes KPI -->
      <div class="kpi-grid">
        <div class="card kpi-card">
          <span class="kpi-label">Revenus</span>
          <strong class="kpi-val text-success">{{ formatEuro(totals.actualIncome) }}</strong>
          <span class="kpi-sub">Prévu : {{ formatEuro(totals.plannedIncome) }}</span>
        </div>

        <div class="card kpi-card">
          <span class="kpi-label">Dépenses</span>
          <strong class="kpi-val">{{ formatEuro(totals.actualExpense) }}</strong>
          <span class="kpi-sub">Prévu : {{ formatEuro(totals.plannedExpense) }}</span>
        </div>

        <div class="card kpi-card kpi-full">
          <div class="kpi-row">
            <div>
              <span class="kpi-label">Épargne nette réelle</span>
              <strong
                class="kpi-val"
                :class="totals.actualSavings >= 0 ? 'text-success' : 'text-danger'"
              >
                {{ formatEuro(totals.actualSavings) }}
              </strong>
            </div>
            <div class="kpi-right">
              <span class="kpi-label">Objectif prévu</span>
              <strong class="kpi-sub-strong">{{ formatEuro(totals.plannedSavings) }}</strong>
            </div>
          </div>
        </div>
      </div>

      <!-- Groupes Prévu vs Réel -->
      <div v-for="group in groupedEntries" :key="group.type" class="group-block">
        <div class="group-title">{{ group.label }}</div>

        <div class="card entries-card">
          <div v-for="entry in group.items" :key="entry.id" class="entry-item">
            <div class="entry-top">
              <span class="entry-name">{{ entry.category?.name }}</span>
              <span class="entry-delta" :class="getDeltaClass(entry)">
                {{ getDeltaLabel(entry) }}
              </span>
            </div>

            <div class="progress-track">
              <div
                class="progress-fill"
                :class="getBarClass(entry)"
                :style="{ width: getProgressWidth(entry) + '%' }"
              />
            </div>

            <div class="entry-inputs">
              <label class="mini-field">
                <span>Prévu</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  :value="entry.planned_amount"
                  @change="updateEntry(entry.id, { planned_amount: $event.target.value })"
                />
              </label>

              <div class="mini-field">
                <span>Réel</span>
                <div class="actual-row">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    :value="entry.actual_amount"
                    @change="updateEntry(entry.id, { actual_amount: $event.target.value })"
                  />
                  <button
                    type="button"
                    class="btn-quick-add"
                    :class="{ active: quickAddId === entry.id }"
                    @click="toggleQuickAdd(entry.id)"
                    title="Ajouter un montant au total"
                  >
                    <Plus :size="16" />
                  </button>
                </div>
              </div>
            </div>

            <!-- Mini champ d'addition rapide -->
            <form
              v-if="quickAddId === entry.id"
              class="quick-add-bar"
              @submit.prevent="submitQuickAdd(entry.id)"
            >
              <input
                v-model="quickAddValue"
                type="number"
                step="0.01"
                class="quick-input"
                placeholder="Montant à ajouter (ex: 45.50)"
                autofocus
              />
              <button type="submit" class="btn-quick-confirm">
                <Check :size="16" /> Ajouter
              </button>
              <button type="button" class="btn-quick-cancel" @click="quickAddId = null">
                <X :size="16" />
              </button>
            </form>
          </div>
        </div>
      </div>

      <!-- Soldes, cohérence & notes -->
      <div class="card meta-card">
        <div class="meta-row">
          <label class="mini-field">
            <span>Solde début (€)</span>
            <input
              type="number"
              step="0.01"
              :value="currentMonthData.starting_balance"
              @change="updateMonthMeta({ starting_balance: Number($event.target.value || 0) })"
            />
          </label>
          <label class="mini-field">
            <span>Solde fin réel (€)</span>
            <input
              type="number"
              step="0.01"
              placeholder="Fin de mois"
              :value="currentMonthData.ending_balance ?? ''"
              @change="
                updateMonthMeta({
                  ending_balance: $event.target.value === '' ? null : Number($event.target.value),
                })
              "
            />
          </label>
        </div>

        <!-- Contrôle de cohérence du solde -->
        <div class="balance-check">
          <div>
            <span class="check-lbl">Solde théorique fin de mois :</span>
            <strong>{{ formatEuro(totals.theoreticalEndingBalance) }}</strong>
          </div>
          <span
            v-if="totals.balanceGap !== null"
            class="gap-badge"
            :class="Math.abs(totals.balanceGap) < 0.01 ? 'gap-ok' : 'gap-warn'"
          >
            {{
              Math.abs(totals.balanceGap) < 0.01
                ? 'Cohérent ✓'
                : `Écart : ${totals.balanceGap > 0 ? '+' : ''}${formatEuro(totals.balanceGap)}`
            }}
          </span>
        </div>

        <label class="mini-field">
          <span>Entrée d'argent non prévue (€)</span>
          <input
            type="number"
            step="0.01"
            min="0"
            placeholder="Ex: vente, remboursement, prime..."
            :value="currentMonthData.unexpected_income ?? 0"
            @change="updateMonthMeta({ unexpected_income: Number($event.target.value || 0) })"
          />
        </label>

        <label class="mini-field">
          <span>Notes du mois (événements exceptionnels)</span>
          <textarea
            rows="2"
            class="notes-input"
            placeholder="Ex: Pneus voiture, week-end..."
            :value="currentMonthData.notes"
            @change="updateMonthMeta({ notes: $event.target.value })"
          />
        </label>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ChevronLeft, ChevronRight, Plus, Check, X } from 'lucide-vue-next'
import { useBudget } from '../composables/useBudget'

const {
  BUDGET_PROFILES,
  activeProfile,
  setProfile,
  categories,
  currentMonthKey,
  currentMonthData,
  entries,
  loading,
  saveStatus,
  totals,
  loadMonth,
  initMonth,
  updateMonthMeta,
  updateEntry,
  addToEntryActual,
  formatEuro,
  formatMonthLabel,
} = useBudget()

const initBalance = ref(0)
const quickAddId = ref(null)
const quickAddValue = ref('')

const GROUPS = [
  { type: 'income', label: 'Revenus' },
  { type: 'fixed_expense', label: 'Charges fixes' },
  { type: 'variable_envelope', label: 'Enveloppes variables' },
]

const groupedEntries = computed(() =>
  GROUPS.map((g) => ({
    ...g,
    items: entries.value.filter((e) => e.category?.type === g.type),
  })).filter((g) => g.items.length > 0)
)

const missingCategoriesCount = computed(() => {
  if (!currentMonthData.value) return 0
  const existingIds = new Set(entries.value.map((e) => e.category_id))
  return categories.value.filter((c) => !existingIds.has(c.id)).length
})

const shiftMonth = (delta) => {
  const [y, m] = currentMonthKey.value.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  const nextKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  quickAddId.value = null
  loadMonth(nextKey)
}

const handleInitMonth = () => {
  initMonth(currentMonthKey.value, initBalance.value)
}

const handleSyncCategories = () => {
  initMonth(currentMonthKey.value, currentMonthData.value?.starting_balance ?? 0)
}

const toggleQuickAdd = (entryId) => {
  if (quickAddId.value === entryId) {
    quickAddId.value = null
  } else {
    quickAddId.value = entryId
    quickAddValue.value = ''
  }
}

const submitQuickAdd = async (entryId) => {
  if (quickAddValue.value === '' || quickAddValue.value === null) return
  await addToEntryActual(entryId, quickAddValue.value)
  quickAddValue.value = ''
  quickAddId.value = null
}

const getProgressWidth = (entry) => {
  const planned = Number(entry.planned_amount || 0)
  const actual = Number(entry.actual_amount || 0)
  if (planned <= 0) return actual > 0 ? 100 : 0
  return Math.min(100, Math.round((actual / planned) * 100))
}

const getBarClass = (entry) => {
  const isIncome = entry.category?.type === 'income'
  const planned = Number(entry.planned_amount || 0)
  const actual = Number(entry.actual_amount || 0)
  if (isIncome) return actual >= planned ? 'bar-success' : 'bar-primary'
  if (actual > planned) return 'bar-danger'
  if (actual >= planned * 0.85) return 'bar-warning'
  return 'bar-success'
}

const getDeltaLabel = (entry) => {
  const diff = Number(entry.planned_amount || 0) - Number(entry.actual_amount || 0)
  const isIncome = entry.category?.type === 'income'
  if (isIncome) {
    const revDiff = Number(entry.actual_amount || 0) - Number(entry.planned_amount || 0)
    return `${revDiff >= 0 ? '+' : ''}${formatEuro(revDiff)}`
  }
  return diff >= 0 ? `Reste ${formatEuro(diff)}` : `Dépassé de ${formatEuro(Math.abs(diff))}`
}

const getDeltaClass = (entry) => {
  const isIncome = entry.category?.type === 'income'
  const actual = Number(entry.actual_amount || 0)
  const planned = Number(entry.planned_amount || 0)
  if (isIncome) return actual >= planned ? 'text-success' : 'text-light'
  return actual > planned ? 'text-danger' : 'text-success'
}

onMounted(() => {
  loadMonth(currentMonthKey.value)
})
</script>

<style scoped>
.budget-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.save-toast {
  position: fixed;
  top: calc(66px + env(safe-area-inset-top));
  right: 16px;
  z-index: 60;
  padding: 6px 12px;
  border-radius: 999px;
  background-color: var(--success);
  color: #ffffff;
  font-size: 0.78rem;
  font-weight: 700;
  box-shadow: var(--shadow);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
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
  transition: background-color 0.15s ease, color 0.15s ease;
}

.profile-btn.active {
  background-color: var(--primary);
  color: #ffffff;
}

.card {
  background-color: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: 14px;
  padding: 14px;
  box-shadow: var(--shadow);
}

.month-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
}

.month-title {
  font-weight: 800;
  font-size: 1rem;
}

.nav-btn {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  background-color: var(--input-bg);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.center-box {
  text-align: center;
  color: var(--text-light);
}

.init-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.init-box h2 {
  font-size: 1.05rem;
  font-weight: 800;
}

.init-box p {
  font-size: 0.85rem;
  color: var(--text-light);
}

.warn-box {
  padding: 10px 12px;
  border-radius: 10px;
  background-color: var(--primary-soft);
  font-size: 0.85rem;
}

.sync-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 0.84rem;
  border-color: var(--primary);
  background-color: var(--primary-soft);
}

.btn-sync {
  padding: 7px 12px;
  border-radius: 8px;
  border: none;
  background-color: var(--primary);
  color: #ffffff;
  font-weight: 700;
  font-size: 0.8rem;
  cursor: pointer;
  flex-shrink: 0;
}

.field-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-light);
}

.input {
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  background-color: var(--input-bg);
  font-size: 0.92rem;
}

.btn-primary {
  padding: 11px 14px;
  border-radius: 10px;
  border: none;
  background: var(--cta-gradient);
  color: #ffffff;
  font-weight: 700;
  cursor: pointer;
}

.kpi-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.kpi-full {
  grid-column: 1 / -1;
}

.kpi-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.kpi-right {
  text-align: right;
  display: flex;
  flex-direction: column;
}

.kpi-label {
  font-size: 0.74rem;
  color: var(--text-light);
  font-weight: 600;
}

.kpi-val {
  font-size: 1.15rem;
  font-weight: 800;
}

.kpi-sub {
  font-size: 0.74rem;
  color: var(--text-light);
}

.kpi-sub-strong {
  font-size: 0.95rem;
  font-weight: 700;
}

.text-success {
  color: var(--success);
}
.text-danger {
  color: var(--danger);
}
.text-light {
  color: var(--text-light);
}

.group-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.group-title {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--text-light);
  text-transform: uppercase;
  letter-spacing: 0.03em;
  padding: 0 4px;
}

.entries-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.entry-item {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-color);
}

.entry-item:last-child {
  padding-bottom: 0;
  border-bottom: none;
}

.entry-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.9rem;
}

.entry-name {
  font-weight: 700;
}

.entry-delta {
  font-size: 0.76rem;
  font-weight: 700;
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
  transition: width 0.25s ease;
}

.bar-success {
  background-color: var(--success);
}
.bar-warning {
  background-color: var(--warning);
}
.bar-danger {
  background-color: var(--danger);
}
.bar-primary {
  background-color: var(--primary);
}

.entry-inputs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.actual-row {
  display: flex;
  gap: 6px;
}

.actual-row input {
  min-width: 0;
  flex: 1;
}

.btn-quick-add {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background-color: var(--primary-soft);
  color: var(--primary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}

.btn-quick-add.active {
  background-color: var(--primary);
  color: #ffffff;
  border-color: var(--primary);
}

.quick-add-bar {
  display: flex;
  gap: 6px;
  margin-top: 2px;
  padding: 8px;
  border-radius: 10px;
  background-color: var(--surface-elevated);
  border: 1px solid var(--border-color);
}

.quick-input {
  flex: 1;
  min-width: 0;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background-color: var(--card-bg);
  font-size: 0.86rem;
  font-weight: 600;
}

.btn-quick-confirm {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 7px 11px;
  border-radius: 8px;
  border: none;
  background-color: var(--primary);
  color: #ffffff;
  font-weight: 700;
  font-size: 0.8rem;
  cursor: pointer;
}

.btn-quick-cancel {
  width: 32px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background-color: var(--card-bg);
  color: var(--text-light);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.mini-field {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 0.72rem;
  color: var(--text-light);
}

.mini-field input,
.notes-input {
  width: 100%;
  padding: 7px 9px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background-color: var(--input-bg);
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--text-main);
  font-family: inherit;
}

.meta-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.meta-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.balance-check {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 9px;
  background-color: var(--surface-elevated);
  border: 1px solid var(--border-color);
  font-size: 0.8rem;
}

.check-lbl {
  color: var(--text-light);
  margin-right: 4px;
}

.gap-badge {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 0.74rem;
  font-weight: 700;
}

.gap-ok {
  background-color: rgba(16, 185, 129, 0.14);
  color: var(--success);
}

.gap-warn {
  background-color: rgba(245, 158, 11, 0.16);
  color: var(--warning);
}
</style>