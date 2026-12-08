<template>
  <div class="app-shell">
    <header class="topbar">
      <div class="topbar-inner">
        <router-link to="/" class="brand-group">
          <div class="ms-logo">MS</div>
          <div class="brand-titles">
            <span class="brand-name">
              MS<span class="accent">{{ moduleBrand.accent }}</span>
            </span>
            <span class="brand-sub">{{ moduleBrand.sub }}</span>
          </div>
        </router-link>

        <div class="topbar-actions">
          <router-link
            v-if="currentModule !== 'hub'"
            to="/"
            class="icon-btn"
            aria-label="Retour au Hub"
            title="Retour à MSHub"
          >
            <LayoutGrid :size="18" />
          </router-link>

          <button
            type="button"
            class="icon-btn"
            @click="toggleTheme"
            :aria-label="isDarkMode ? 'Mode clair' : 'Mode sombre'"
          >
            {{ isDarkMode ? '☀️' : '🌙' }}
          </button>
        </div>
      </div>
    </header>

    <main class="main-scroll">
      <div class="content-container">
        <router-view />
      </div>
    </main>

    <nav class="bottom-tabbar">
      <div
        class="tabbar-inner"
        :style="{ gridTemplateColumns: `repeat(${navItems.length}, 1fr)` }"
      >
        <router-link
          v-for="item in navItems"
          :key="item.path"
          :to="item.path"
          class="tab-link"
          :class="{ active: isTabActive(item.path) }"
        >
          <div class="tab-icon-wrap">
            <component
              :is="item.icon"
              :size="20"
              :stroke-width="isTabActive(item.path) ? 2.4 : 1.9"
            />
          </div>
          <span class="tab-label">{{ item.label }}</span>
        </router-link>
      </div>
    </nav>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import {
  LayoutGrid,
  ClipboardList,
  ShoppingCart,
  Package,
  History,
  Sparkles,
  Wallet,
  TrendingUp,
  SlidersHorizontal,
} from 'lucide-vue-next'
import { useTheme } from '../composables/useTheme'
import { useSector } from '../../modules/courses/composables/useSector'

const route = useRoute()
const { isDarkMode, toggleTheme } = useTheme()
const { activeSector } = useSector()

const currentModule = computed(() => route.meta?.module || 'hub')

const moduleBrand = computed(() => {
  if (currentModule.value === 'courses') {
    return { accent: 'Courses', sub: `📍 ${activeSector.value}` }
  }
  if (currentModule.value === 'budget') {
    return { accent: 'Budget', sub: 'Pilotage mensuel' }
  }
  return { accent: 'Hub', sub: 'Espace personnel' }
})

const navItems = computed(() => {
  if (currentModule.value === 'courses') {
    return [
      { path: '/courses/draft', label: 'Brouillon', icon: ClipboardList },
      { path: '/courses/shopping', label: 'En Rayon', icon: ShoppingCart },
      { path: '/courses/stock', label: 'Stock', icon: Package },
      { path: '/courses/history', label: 'Historique', icon: History },
      { path: '/courses/bonus', label: 'Bonus', icon: Sparkles },
    ]
  }
  if (currentModule.value === 'budget') {
    return [
      { path: '/budget/dashboard', label: 'Mensuel', icon: Wallet },
      { path: '/budget/history', label: 'Évolution', icon: TrendingUp },
      { path: '/budget/categories', label: 'Catégories', icon: SlidersHorizontal },
    ]
  }
  return [
    { path: '/', label: 'Hub', icon: LayoutGrid },
    { path: '/courses/draft', label: 'Courses', icon: ShoppingCart },
    { path: '/budget/dashboard', label: 'Budget', icon: Wallet },
  ]
})

const isTabActive = (path) => {
  if (path === '/') return route.path === '/'
  return route.path.startsWith(path)
}
</script>

<style scoped>
.app-shell {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  background-color: var(--bg-color);
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 40;
  background-color: var(--card-bg);
  border-bottom: 1px solid var(--border-color);
  padding-top: env(safe-area-inset-top);
}

.topbar-inner {
  max-width: 540px;
  margin: 0 auto;
  height: 58px;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.brand-group {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ms-logo {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background-color: var(--primary);
  color: #ffffff;
  font-weight: 800;
  font-size: 1rem;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.brand-titles {
  display: flex;
  flex-direction: column;
}

.brand-name {
  font-size: 1.05rem;
  font-weight: 800;
  line-height: 1.1;
  color: var(--text-main);
}

.brand-name .accent {
  color: var(--primary);
}

.brand-sub {
  font-size: 0.72rem;
  color: var(--text-light);
  margin-top: 2px;
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.icon-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid var(--border-color);
  background-color: var(--input-bg);
  color: var(--text-main);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
  cursor: pointer;
}

.main-scroll {
  flex: 1;
  width: 100%;
  padding-bottom: calc(100px + env(safe-area-inset-bottom));
}

.content-container {
  max-width: 540px;
  margin: 0 auto;
  padding: 14px 16px;
}

.bottom-tabbar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 50;
  background-color: var(--nav-bg);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-top: 1px solid var(--border-color);
  padding-bottom: env(safe-area-inset-bottom);
}

.tabbar-inner {
  max-width: 540px;
  margin: 0 auto;
  height: 64px;
  display: grid;
}

.tab-link {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  color: var(--text-light);
  transition: color 0.15s ease;
}

.tab-link.active {
  color: var(--primary);
}

.tab-icon-wrap {
  padding: 3px 12px;
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tab-link.active .tab-icon-wrap {
  background-color: var(--primary-soft);
}

.tab-label {
  font-size: 0.68rem;
  font-weight: 600;
}
</style>