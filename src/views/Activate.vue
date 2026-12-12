<script setup lang="ts">
import { ref, onMounted } from "vue";
import { api } from "../types";
import { t } from "../i18n";
const password = ref(""),
  confirm = ref(""),
  error = ref(""),
  busy = ref(false),
  done = ref(false),
  hasInvite = ref(false);
let accessToken = "",
  refreshToken = "";
onMounted(() => {
  const params = new URLSearchParams(location.hash.slice(1));
  accessToken = params.get("access_token") || "";
  refreshToken = params.get("refresh_token") || "";
  hasInvite.value = !!accessToken && !!refreshToken;
  history.replaceState(null, "", location.pathname);
  if (!hasInvite.value)
    error.value = "Open your invitation email to set up the account.";
});
async function activate() {
  if (password.value !== confirm.value) {
    error.value = "Passwords do not match.";
    return;
  }
  busy.value = true;
  error.value = "";
  try {
    await api("/api/activate", {
      method: "POST",
      body: JSON.stringify({
        accessToken,
        refreshToken,
        password: password.value,
      }),
    });
    done.value = true;
    accessToken = "";
    refreshToken = "";
    password.value = "";
    confirm.value = "";
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <section class="page auth-page">
    <div class="eyebrow">VeriDegree</div>
    <h1>{{ t("Set your password") }}</h1>
    <div v-if="done" class="form-card">
      <h2>Your account is ready.</h2>
      <p>
        Your administrator must approve the issuer account before you can issue
        certificates.
      </p>
      <RouterLink to="/login" class="button primary full">{{
        t("Sign in")
      }}</RouterLink>
    </div>
    <form v-else class="form-card" @submit.prevent="activate">
      <p>Use at least 12 characters. Keep the invitation link private.</p>
      <div class="form-grid">
        <label class="span-2"
          >{{ t("Password")
          }}<input
            v-model="password"
            required
            minlength="12"
            maxlength="128"
            type="password"
            autocomplete="new-password"
            :disabled="!hasInvite" /></label
        ><label class="span-2"
          >{{ t("Confirm password")
          }}<input
            v-model="confirm"
            required
            minlength="12"
            maxlength="128"
            type="password"
            autocomplete="new-password"
            :disabled="!hasInvite"
        /></label>
      </div>
      <p v-if="error" class="alert error" role="alert">{{ error }}</p>
      <button class="button primary full" :disabled="busy || !hasInvite">
        {{ t("Activate account") }}
      </button>
    </form>
  </section>
</template>
