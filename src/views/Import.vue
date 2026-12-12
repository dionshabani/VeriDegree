<script setup lang="ts">
import { ref } from "vue";
import { api } from "../types";
import { t } from "../i18n";
const csv = ref(""),
  rows = ref<any[]>([]),
  error = ref(""),
  results = ref<any[]>([]),
  busy = ref(false);
const template =
  "studentName,studentId,studentEmail,degree,field,issueDate,graduationDate,honors,language\nArta Krasniqi,DEMO-CSV-001,student@veridegree.local,Bachelor of Science,Computer Science,2026-11-30,2026-07-15,,en\n";
function download() {
  const url = URL.createObjectURL(new Blob([template], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "veridegree-import.csv";
  a.click();
  URL.revokeObjectURL(url);
}
async function file(event: Event) {
  const f = (event.target as HTMLInputElement).files?.[0];
  if (f) {
    csv.value = await f.text();
    rows.value = [];
    results.value = [];
  }
}
async function run(preview: boolean) {
  busy.value = true;
  error.value = "";
  try {
    const r = await api<any>("/api/import", {
      method: "POST",
      body: JSON.stringify({ csv: csv.value, preview }),
    });
    if (preview) rows.value = r.rows;
    else {
      results.value = r.results;
      rows.value = [];
    }
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <section class="page">
    <RouterLink class="back" to="/">{{ t("Back") }}</RouterLink>
    <h1>{{ t("Import CSV") }}</h1>
    <p>
      {{
        t("Review all rows before issuing. Maximum 25 credentials per batch.")
      }}
    </p>
    <div class="form-card">
      <button class="button secondary" @click="download">
        {{ t("Download template") }}</button
      ><label class="file-input"
        >CSV<input type="file" accept=".csv,text/csv" @change="file" /></label
      ><textarea
        v-model="csv"
        rows="7"
        aria-label="CSV"
        @input="
          rows = [];
          results = [];
        "
      />
      <div class="form-actions">
        <button
          class="button secondary"
          :disabled="busy || !csv"
          @click="run(true)"
        >
          {{ t("Preview CSV") }}</button
        ><button
          v-if="rows.length"
          class="button primary"
          :disabled="busy"
          @click="run(false)"
        >
          {{ busy ? "…" : t("Issue batch") }} ({{ rows.length }})
        </button>
      </div>
      <p v-if="error" class="alert error" role="alert">{{ error }}</p>
      <div v-if="rows.length" class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{{ t("Graduate") }}</th>
              <th>{{ t("Email") }}</th>
              <th>{{ t("Qualification") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in rows" :key="i">
              <td>{{ row.studentName }}</td>
              <td>{{ row.studentEmail }}</td>
              <td>{{ row.degree }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div
        v-for="result in results"
        :key="result.row"
        class="alert"
        :class="result.ok ? 'success' : 'error'"
      >
        Row {{ result.row }}:
        <RouterLink
          v-if="result.ok"
          :to="`/credentials/${result.record.credentialId}`"
          >{{ result.record.credentialId }}</RouterLink
        ><span v-else>{{ result.message }}</span>
      </div>
    </div>
  </section>
</template>
