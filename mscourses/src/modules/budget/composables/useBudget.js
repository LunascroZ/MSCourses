import { ref, computed } from 'vue'
import { supabase } from '../../../core/supabase.js'

const categories = ref([])
const months = ref([])
const currentMonthKey = ref(new Date().toISOString().slice(0, 7)) // YYYY-MM
const currentMonthData = ref(null)
const entries = ref([])
const allHistory = ref([])
const loading = ref(false)
const errorMsg = ref('')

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
  const loadCategories = async () => {
    const { data, error } = await supabase
      .from('budget_categories')
      .select('*')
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
        name: name.trim(),
        type,
        default_planned_amount: Number(default_planned_amount || 0),
      },
    ])
    if (error) throw error
    await loadCategories()
  }

  const updateCategory = async (id, updates) => {
    const { error } = await supabase
      .from('budget_categories')
      .update(updates)
      .eq('id', id)
    if (error) throw error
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
      })
      if (error) throw error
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
  }

  const loadHistory = async () => {
    loading.value = true
    errorMsg.value = ''
    try {
      const { data, error } = await supabase
        .from('budget_months')
        .select('*, entries:budget_entries(*, category:budget_categories(name, type))')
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

    return {
      plannedIncome,
      actualIncome,
      plannedExpense,
      actualExpense,
      plannedSavings: plannedIncome - plannedExpense,
      actualSavings: actualIncome - actualExpense,
    }
  })

  return {
    categories,
    months,
    currentMonthKey,
    currentMonthData,
    entries,
    allHistory,
    loading,
    errorMsg,
    totals,
    loadCategories,
    addCategory,
    updateCategory,
    archiveCategory,
    loadMonth,
    initMonth,
    updateMonthMeta,
    updateEntry,
    loadHistory,
    formatEuro,
    formatMonthLabel,
  }
}