import { ref, computed } from 'vue'
import { supabase } from '../../../core/supabase.js'

export const BUDGET_PROFILES = [
  { id: 'matthew', label: 'Matthew' },
  { id: 'julie', label: 'Julie' },
]

const activeProfile = ref(localStorage.getItem('msbudget_profile') || 'matthew')
const categories = ref([])
const currentMonthKey = ref(new Date().toISOString().slice(0, 7))
const currentMonthData = ref(null)
const entries = ref([])
const allHistory = ref([])
const loading = ref(false)
const errorMsg = ref('')
const saveStatus = ref('')
let saveTimer = null

function notifySaved() {
  saveStatus.value = 'Enregistré ✓'
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveStatus.value = ''
  }, 1800)
}

export function formatEuro(val) {
  const num = Number(val || 0)
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 2,
  }).format(num)
}

export function formatMonthLabel(monthKey) {
  if (!monthKey) return ''
  const [y, m] = monthKey.split('-').map(Number)
  const date = new Date(y, m - 1, 1)
  const label = date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function useBudget() {
  const setProfile = async (profileId) => {
    if (!profileId || profileId === activeProfile.value) return
    activeProfile.value = profileId
    localStorage.setItem('msbudget_profile', profileId)
    await Promise.all([loadMonth(currentMonthKey.value), loadHistory()])
  }

  const loadCategories = async () => {
    const { data, error } = await supabase
      .from('budget_categories')
      .select('*')
      .eq('profile', activeProfile.value)
      .eq('is_archived', false)
      .order('type')
      .order('sort_order')
      .order('name')

    if (error) {
      errorMsg.value = error.message
      return
    }
    categories.value = data || []
  }

  const addCategory = async ({ name, type, default_planned_amount }) => {
    const { error } = await supabase.from('budget_categories').insert([
      {
        profile: activeProfile.value,
        name: name.trim(),
        type,
        default_planned_amount: Number(default_planned_amount || 0),
      },
    ])
    if (error) throw error
    notifySaved()
    await loadCategories()
  }

  const updateCategory = async (id, updates) => {
    const { error } = await supabase
      .from('budget_categories')
      .update(updates)
      .eq('id', id)
    if (error) throw error
    notifySaved()
    await loadCategories()
  }

  const archiveCategory = async (id) => {
    await updateCategory(id, { is_archived: true })
  }

  const loadMonth = async (monthKey = currentMonthKey.value) => {
    loading.value = true
    errorMsg.value = ''
    currentMonthKey.value = monthKey

    try {
      await loadCategories()

      const { data: monthRow, error: mErr } = await supabase
        .from('budget_months')
        .select('*')
        .eq('profile', activeProfile.value)
        .eq('month', monthKey)
        .maybeSingle()

      if (mErr) throw mErr
      currentMonthData.value = monthRow

      if (monthRow) {
        const { data: entryRows, error: eErr } = await supabase
          .from('budget_entries')
          .select('*, category:budget_categories(*)')
          .eq('month_id', monthRow.id)

        if (eErr) throw eErr
        entries.value = entryRows || []
      } else {
        entries.value = []
      }
    } catch (err) {
      errorMsg.value = err.message || 'Erreur de chargement'
    } finally {
      loading.value = false
    }
  }

  const initMonth = async (monthKey, startingBalance = 0) => {
    loading.value = true
    errorMsg.value = ''
    try {
      const { error } = await supabase.rpc('init_budget_month', {
        p_month: monthKey,
        p_starting_balance: Number(startingBalance || 0),
        p_profile: activeProfile.value,
      })
      if (error) throw error
      notifySaved()
      await loadMonth(monthKey)
    } catch (err) {
      errorMsg.value = err.message || "Erreur lors de l'initialisation"
    } finally {
      loading.value = false
    }
  }

  const updateMonthMeta = async (updates) => {
    if (!currentMonthData.value) return
    const { data, error } = await supabase
      .from('budget_months')
      .update(updates)
      .eq('id', currentMonthData.value.id)
      .select()
      .single()

    if (error) throw error
    currentMonthData.value = data
    notifySaved()
  }

  const updateEntry = async (entryId, { planned_amount, actual_amount }) => {
    const payload = {}
    if (planned_amount !== undefined) payload.planned_amount = Number(planned_amount || 0)
    if (actual_amount !== undefined) payload.actual_amount = Number(actual_amount || 0)

    const { error } = await supabase
      .from('budget_entries')
      .update(payload)
      .eq('id', entryId)

    if (error) throw error

    const target = entries.value.find((e) => e.id === entryId)
    if (target) Object.assign(target, payload)
    notifySaved()
  }

  const addToEntryActual = async (entryId, delta) => {
    const numDelta = Number(delta)
    if (!numDelta || Number.isNaN(numDelta)) return
    const target = entries.value.find((e) => e.id === entryId)
    if (!target) return
    const nextTotal = Math.max(0, Math.round((Number(target.actual_amount || 0) + numDelta) * 100) / 100)
    await updateEntry(entryId, { actual_amount: nextTotal })
  }

  const loadHistory = async () => {
    loading.value = true
    errorMsg.value = ''
    try {
      const { data, error } = await supabase
        .from('budget_months')
        .select('*, entries:budget_entries(*, category:budget_categories(id, name, type, default_planned_amount))')
        .eq('profile', activeProfile.value)
        .order('month', { ascending: false })
        .limit(12)

      if (error) throw error
      allHistory.value = data || []
    } catch (err) {
      errorMsg.value = err.message || "Erreur chargement de l'historique"
    } finally {
      loading.value = false
    }
  }

  const totals = computed(() => {
    let plannedIncome = 0
    let actualIncome = 0
    let plannedExpense = 0
    let actualExpense = 0

    for (const e of entries.value) {
      const type = e.category?.type
      if (type === 'income') {
        plannedIncome += Number(e.planned_amount || 0)
        actualIncome += Number(e.actual_amount || 0)
      } else {
        plannedExpense += Number(e.planned_amount || 0)
        actualExpense += Number(e.actual_amount || 0)
      }
    }

    const unexpectedIncome = Number(currentMonthData.value?.unexpected_income || 0)
    actualIncome += unexpectedIncome

    const startingBalance = Number(currentMonthData.value?.starting_balance || 0)
    const theoreticalEndingBalance = Math.round((startingBalance + actualIncome - actualExpense) * 100) / 100
    const endingBalance = currentMonthData.value?.ending_balance
    const balanceGap =
      endingBalance !== null && endingBalance !== undefined
        ? Math.round((Number(endingBalance) - theoreticalEndingBalance) * 100) / 100
        : null

    return {
      plannedIncome,
      actualIncome,
      plannedExpense,
      actualExpense,
      plannedSavings: plannedIncome - plannedExpense,
      actualSavings: actualIncome - actualExpense,
      theoreticalEndingBalance,
      balanceGap,
    }
  })

  return {
    BUDGET_PROFILES,
    activeProfile,
    setProfile,
    categories,
    currentMonthKey,
    currentMonthData,
    entries,
    allHistory,
    loading,
    errorMsg,
    saveStatus,
    totals,
    loadCategories,
    addCategory,
    updateCategory,
    archiveCategory,
    loadMonth,
    initMonth,
    updateMonthMeta,
    updateEntry,
    addToEntryActual,
    loadHistory,
    formatEuro,
    formatMonthLabel,
  }
}