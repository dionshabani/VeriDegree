<script setup lang="ts">
import { reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { api, type CredentialRecord } from "../types";
import { session } from "../session";
import { t } from "../i18n";
const today = new Date().toISOString().slice(0, 10),
  busy = ref(false),
  error = ref(""),
  router = useRouter();
const form = reactive({
  studentName: "",
  studentId: "",
  studentEmail: "",
  degree: "Bachelor of Science",
  field: "",
  honors: "",
  graduationDate: today,
  issueDate: today,
  language: "en",
});
const fields = [
  ["studentName", "Full legal name", "text"],
  ["studentId", "Student ID", "text"],
  ["studentEmail", "Student email", "email"],
  ["degree", "Degree or award", "text"],
  ["field", "Field of study", "text"],
  ["honors", "Honours", "text"],
  ["graduationDate", "Graduation date", "date"],
  ["issueDate", "Issue date", "date"],
] as const;
async function submit() {
  busy.value = true;
  error.value = "";
  try {
    const record = await api<CredentialRecord>("/api/credentials", {
      method: "POST",
      body: JSON.stringify(form),
    });
    router.push(`/credentials/${record.credentialId}`);
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <section class="page narrow">
    <RouterLink class="back" to="/">{{ t("Back to credentials") }}</RouterLink>
    <h1>{{ t("Issue an academic credential") }}</h1>
    <p>{{ t("Your institution") }}: {{ session.user?.institution }}</p>
    <form class="form-card" @submit.prevent="submit">
      <div class="form-grid">
        <label v-for="[key, label, type] in fields" :key="key"
          >{{ t(label)
          }}<input
            v-model="form[key]"
            :type="type"
            :required="key !== 'honors'"
            :maxlength="key === 'studentName' ? 120 : 160" /></label
        ><label
          >{{ t("Credential language")
          }}<select v-model="form.language">
            <option value="en">English</option>
            <option value="sq">Shqip</option>
          </select></label
        >
      </div>
      <p v-if="error" class="alert error" role="alert">{{ error }}</p>
      <div class="form-actions">
        <RouterLink to="/" class="button secondary">{{
          t("Cancel")
        }}</RouterLink
        ><button class="button primary" :disabled="busy">
          {{ t(busy ? "Registering credential…" : "Issue credential") }}
        </button>
      </div>
    </form>
  </section>
</template>
