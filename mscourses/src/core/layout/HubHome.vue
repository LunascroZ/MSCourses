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
          <h2>MSCourses</h2>
          <p>Listes de courses, rayons, stock & recettes</p>
        </div>
        <ChevronRight :size="20" class="chevron" />
      </router-link>

      <router-link to="/budget/dashboard" class="module-card">
        <div class="module-icon budget-icon">
          <Wallet :size="24" />
        </div>
        <div class="module-info">
          <h2>MSBudget</h2>
          <p>Prévisionnel mensuel, enveloppes & suivi M-1</p>
        </div>
        <ChevronRight :size="20" class="chevron" />
      </router-link>
    </div>
  </div>
</template>

<script setup>
import { ShoppingCart, Wallet, ChevronRight } from 'lucide-vue-next'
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
}

.module-info h2 {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--text-main);
}

.module-info p {
  font-size: 0.8rem;
  color: var(--text-light);
  margin-top: 2px;
}

.chevron {
  color: var(--text-light);
}
</style>