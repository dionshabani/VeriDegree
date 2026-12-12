<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import { useRouter, useRoute } from "vue-router";
import {
  Award,
  LayoutDashboard,
  BadgePlus,
  ScanSearch,
  Menu,
} from "lucide-vue-next";
import { session, signOut } from "./session";
import { language, setLanguage, t } from "./i18n";
const open = ref(false),
  registry = ref(false),
  router = useRouter();
const route = useRoute();
let healthTimer: ReturnType<typeof setInterval> | undefined;
async function checkHealth() {
  try {
    registry.value = (
      await fetch("/api/health").then((r) => r.json())
    ).reachable;
  } catch {
    registry.value = false;
  }
}
onMounted(() => {
  void checkHealth();
  healthTimer = setInterval(checkHealth, 20000);
});
onUnmounted(() => clearInterval(healthTimer));
async function logout() {
  await signOut();
  router.push("/login");
}
</script>
<template>
  <div class="shell" :class="{ 'demo-mode': route.path === '/demo' }">
    <aside v-if="route.path !== '/demo'" :class="{ open }">
      <RouterLink to="/" class="brand"
        ><span class="brand-mark"><Award /></span>VeriDegree</RouterLink
      >
      <nav @click="open = false">
        <RouterLink to="/demo">Diploma Fraud Challenge</RouterLink>
        <RouterLink to="/"
          ><LayoutDashboard />{{
            t(
              session.user?.role === "student"
                ? "My credentials"
                : session.user?.role === "admin"
                  ? "Issuer approvals"
                  : "Overview",
            )
          }}</RouterLink
        ><RouterLink
          v-if="session.user?.role === 'issuer' && session.user.approved"
          to="/issue"
          ><BadgePlus />{{ t("Issue credential") }}</RouterLink
        ><RouterLink
          v-if="session.user?.role === 'issuer' && session.user.approved"
          to="/import"
          >{{ t("Import CSV") }}</RouterLink
        ><RouterLink to="/verify"
          ><ScanSearch />{{ t("Verify credential") }}</RouterLink
        >
      </nav>
      <div class="aside-bottom">
        <label class="language-picker"
          >Language / Gjuha<select
            :value="language"
            @change="setLanguage(($event.target as HTMLSelectElement).value)"
          >
            <option value="en">English</option>
            <option value="sq">Shqip</option>
          </select></label
        >
        <div class="network">
          <span :class="registry ? 'online' : 'offline'" />Registry
          {{ registry ? "connected" : "offline" }}
        </div>
        <div v-if="session.user" class="account-info">
          <strong>{{ session.user.email }}</strong
          ><small>{{
            session.user.institution ||
            t(session.user.role === "student" ? "Student" : "Administrator")
          }}</small
          ><button class="button secondary" @click="logout">
            {{ t("Sign out") }}
          </button>
        </div>
        <RouterLink v-else class="button secondary" to="/login">{{
          t("Sign in")
        }}</RouterLink>
      </div>
    </aside>
    <header v-if="route.path !== '/demo'" class="mobile-head">
      <button class="icon-btn" aria-label="Menu" @click="open = !open">
        <Menu /></button
      ><span class="brand">VeriDegree</span>
    </header>
    <main><RouterView /></main>
  </div>
</template>
