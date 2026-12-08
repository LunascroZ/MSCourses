<template>
  <div class="budget-page">
    <Transition name="fade">
      <div v-if="saveStatus" class="save-toast">{{ saveStatus }}</div>
    </Transition>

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

    <div class="section-header">
      <h1>Catégories & Cibles</h1>
      <p>Définis tes montants prévus par défaut pour chaque mois</p>
    </div>

    <form class="card add-form" @submit.prevent="handleAdd">
      <div class="form-row">
        <input
          v-model="newName"
          type="text"
          placeholder="Ex: Courses, Loyer, Salaire..."
          class="input"
          required
        />
        <input
          v-model.number="newAmount"
          type="number"
          step="0.01"
          min="0"
          placeholder="€ / mois"
          class="input amount-input"
          required
        />
      </div>

      <div class="form-row">
        <select v-model="newType" class="input">
          <option value="income">Revenu</option>
          <option value="fixed_expense">Charge fixe</option>
          <option value="variable_envelope">Enveloppe variable</option>
        </select>

        <button type="submit" class="btn-primary" :disabled="saving">
          <Plus :size="16" /> Ajouter
        </button>
      </div>
      <p v-if="localError" class="error-text">{{ localError }}</p>
    </form>

    <div v-for="group in groupedCategories" :key="group.type" class="group-block">
      <div class="group-title">
        <span>{{ group.label }}</span>
        <span class="group-total">{{ formatEuro(group.total) }}</span>
      </div>

      <div v-if="group.items.length === 0" class="empty-card">
        Aucune catégorie dans cette section
      </div>

      <div v-else class="card list-card">
        <div v-for="cat in group.items" :key="cat.id" class="cat-row">
          <div class="cat-name">{{ cat.name }}</div>
          <div class="cat-controls">
            <input
              type="number"
              step="0.01"
              min="0"
              class="inline-amount"
              :value="cat.default_planned_amount"
              @change="handleUpdateAmount(cat.id, $event.target.value)"
            />
            <span class="euro-sign">€</span>
            <button
              type="button"
              class="btn-icon-danger"
              @click="handleArchive(cat.id)"
              title="Archiver"
            >
              <Trash2 :size="16" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { Plus, Trash2 } from 'lucide-vue-next'
import { useBudget } from '../composables/useBudget'

const {
  BUDGET_PROFILES,
  activeProfile,
  setProfile,
  categories,
  saveStatus,
  loadCategories,
  addCategory,
  updateCategory,
  archiveCategory,
  formatEuro,
} = useBudget()

const newName = ref('')
const newAmount = ref('')
const newType = ref('variable_envelope')
const saving = ref(false)
const localError = ref('')

const GROUPS = [
  { type: 'income', label: 'Revenus' },
  { type: 'fixed_expense', label: 'Charges fixes' },
  { type: 'variable_envelope', label: 'Enveloppes variables' },
]

const groupedCategories = computed(() =>
  GROUPS.map((g) => {
    const items = categories.value.filter((c) => c.type === g.type)
    const total = items.reduce((acc, c) => acc + Number(c.default_planned_amount || 0), 0)
    return { ...g, items, total }
  })
)

const handleAdd = async () => {
  localError.value = ''
  saving.value = true
  try {
    await addCategory({
      name: newName.value,
      type: newType.value,
      default_planned_amount: newAmount.value,
    })
    newName.value = ''
    newAmount.value = ''
  } catch (err) {
    localError.value = err.message
  } finally {
    saving.value = false
  }
}

const handleUpdateAmount = async (id, value) => {
  try {
    await updateCategory(id, { default_planned_amount: Number(value || 0) })
  } catch (err) {
    localError.value = err.message
  }
}

const handleArchive = async (id) => {
  if (!confirm('Archiver cette catégorie pour les prochains mois ?')) return
  await archiveCategory(id)
}

onMounted(() => {
  loadCategories()
})
</script>

<style scoped>
.budget-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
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

.card {
  background-color: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: 14px;
  padding: 14px;
  box-shadow: var(--shadow);
}

.add-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.form-row {
  display: flex;
  gap: 8px;
}

.input {
  flex: 1;
  min-width: 0;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  background-color: var(--input-bg);
  font-size: 0.9rem;
}

.amount-input {
  max-width: 110px;
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 14px;
  border-radius: 10px;
  border: none;
  background: var(--cta-gradient);
  color: #ffffff;
  font-weight: 700;
  font-size: 0.88rem;
  cursor: pointer;
}

.group-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.group-title {
  display: flex;
  justify-content: space-between;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--text-light);
  text-transform: uppercase;
  letter-spacing: 0.03em;
  padding: 0 4px;
}

.group-total {
  color: var(--text-main);
}

.empty-card {
  padding: 14px;
  border-radius: 12px;
  border: 1px dashed var(--border-color);
  text-align: center;
  font-size: 0.82rem;
  color: var(--text-light);
}

.list-card {
  padding: 6px 14px;
}

.cat-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px solid var(--border-color);
}

.cat-row:last-child {
  border-bottom: none;
}

.cat-name {
  font-weight: 600;
  font-size: 0.92rem;
}

.cat-controls {
  display: flex;
  align-items: center;
  gap: 6px;
}

.inline-amount {
  width: 82px;
  padding: 6px 8px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background-color: var(--input-bg);
  text-align: right;
  font-weight: 600;
  font-size: 0.88rem;
}

.euro-sign {
  font-size: 0.85rem;
  color: var(--text-light);
}

.btn-icon-danger {
  background: transparent;
  border: none;
  color: var(--text-light);
  padding: 6px;
  cursor: pointer;
}

.btn-icon-danger:hover {
  color: var(--danger);
}

.error-text {
  color: var(--danger);
  font-size: 0.8rem;
}
</style>