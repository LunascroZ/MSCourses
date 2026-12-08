<template>
  <div v-if="authLoading" class="splash-screen">
    <div class="ms-logo">MS</div>
    <p>Chargement de MSHub...</p>
  </div>

  <Login v-else-if="!session" />

  <router-view v-else />
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { supabase } from './core/supabase'
import Login from './core/Login.vue'

const session = ref(null)
const authLoading = ref(true)

onMounted(async () => {
  const { data } = await supabase.auth.getSession()
  session.value = data.session
  authLoading.value = false

  supabase.auth.onAuthStateChange((_event, newSession) => {
    session.value = newSession
  })
})
</script>

<style scoped>
.splash-screen {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--text-light);
  font-size: 0.9rem;
}

.ms-logo {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background-color: var(--primary);
  color: #ffffff;
  font-weight: 800;
  font-size: 1.15rem;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>