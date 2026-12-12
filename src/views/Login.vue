<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import { api } from "../types";
import { loadSession, session } from "../session";
import { t } from "../i18n";
const email = ref(""),
  password = ref(""),
  error = ref(""),
  busy = ref(false),
  router = useRouter();
onMounted(loadSession);
async function submit() {
  busy.value = true;
  error.value = "";
  try {
    await api("/api/login", {
      method: "POST",
      body: JSON.stringify({ email: email.value, password: password.value }),
    });
    await loadSession();
    router.push("/");
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}
function demo(role: string) {
  email.value = `${role}@veridegree.local`;
  password.value = "VeriDegreeDemo2026!";
  submit();
}
</script>
<template>
  <section class="page auth-page">
    <div class="eyebrow">VeriDegree</div>
    <h1>{{ t("Sign in") }}</h1>
    <div v-if="session.error" class="alert error" role="alert">
      {{ session.error }}
      <button type="button" class="button secondary" @click="loadSession">
        {{ t("Retry") }}
      </button>
    </div>
    <p class="lead">
      {{ t("Access your credentials and manage who can verify them.") }}
    </p>
    <form class="form-card" @submit.prevent="submit">
      <div class="form-grid">
        <label class="span-2"
          >{{ t("Email")
          }}<input
            v-model="email"
            type="email"
            autocomplete="username"
            required /></label
        ><label class="span-2"
          >{{ t("Password")
          }}<input
            v-model="password"
            type="password"
            autocomplete="current-password"
            required
        /></label>
      </div>
      <p v-if="error" role="alert" class="alert error">{{ error }}</p>
      <button class="button primary full" :disabled="busy">
        {{ t("Sign in") }}
      </button>
      <p class="login-note">
        {{
          t("No account? Contact your university registrar to arrange access.")
        }}
      </p>
    </form>
    <div v-if="session.mode === 'local-demo'" class="form-card">
      <h2>{{ t("Local demonstration") }}</h2>
      <p>{{ t("Choose a demo account") }}</p>
      <div class="demo-accounts">
        <button
          v-for="[role, label] in [
            ['issuer', 'University issuer'],
            ['student', 'Student'],
            ['admin', 'Administrator'],
          ]"
          :key="role"
          :disabled="busy"
          class="button secondary"
          @click="demo(role)"
        >
          {{ t(label) }}
        </button>
      </div>
      <p>{{ t("Only approved university staff can issue credentials.") }}</p>
    </div>
  </section>
</template>
