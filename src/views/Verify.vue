<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useRoute } from "vue-router";
import { t } from "../i18n";
const route = useRoute(),
  input = ref(String(route.params.id || "")),
  busy = ref(false),
  result = ref<any>(null),
  outcome = ref("");
const titles: Record<string, string> = {
  valid: "Valid",
  revoked: "Revoked",
  tampered: "Tampered",
  not_found: "Not found",
  unavailable: "Service unavailable",
};
const descriptions: Record<string, string> = {
  valid: "This credential is valid.",
  revoked: "This credential has been revoked by its issuer.",
  tampered: "The credential does not match its blockchain proof.",
  not_found: "This link is unavailable, disabled or expired.",
  unavailable: "Try again when the verification service is available.",
};
async function verify() {
  busy.value = true;
  result.value = null;
  outcome.value = "";
  try {
    let token = input.value.trim();
    if (token.startsWith("http"))
      token = new URL(token).pathname.split("/").pop() || "";
    const res = await fetch(`/api/verify?token=${encodeURIComponent(token)}`);
    const data = await res.json();
    outcome.value = data.outcome || "unavailable";
    if (res.ok) result.value = data;
  } catch {
    outcome.value = "unavailable";
  } finally {
    busy.value = false;
  }
}
onMounted(() => {
  if (input.value) verify();
});
</script>
<template>
  <section class="verify-page">
    <div class="verify-hero">
      <div class="public-brand">VeriDegree</div>
      <div class="verify-copy">
        <div class="eyebrow light">
          {{ t("Independent credential verification") }}
        </div>
        <h1>{{ t("Verify a qualification.") }}</h1>
        <p>{{ t("Paste the verification link shared by the graduate.") }}</p>
        <form class="verify-search" @submit.prevent="verify">
          <input
            v-model="input"
            :aria-label="t('Verification link')"
            :placeholder="t('Verification link')"
          /><button :disabled="busy">{{ t("Verify") }}</button>
        </form>
        <p class="privacy">
          {{ t("Only information shared by the graduate is displayed.") }}
        </p>
      </div>
    </div>
    <div class="verify-result-wrap">
      <div v-if="busy" class="result-card loading">
        <h2>{{ t("Checking the Registry…") }}</h2>
      </div>
      <article
        v-else-if="outcome"
        class="result-card"
        :class="outcome === 'valid' ? 'valid' : 'invalid'"
      >
        <div class="result-top">
          <div>
            <div class="eyebrow">VeriDegree</div>
            <h2>{{ t(titles[outcome]) }}</h2>
            <p>{{ t(descriptions[outcome]) }}</p>
          </div>
          <span
            class="status-pill"
            :class="outcome === 'valid' ? 'active' : 'revoked'"
            >{{ t(titles[outcome]) }}</span
          >
        </div>
        <template v-if="result && ['valid', 'revoked'].includes(outcome)"
          ><div class="credential-summary">
            <div>
              <small>{{ t("Awarded to") }}</small
              ><strong>{{ result.tar.data.holder?.name }}</strong>
            </div>
            <div>
              <small>{{ t("Qualification") }}</small
              ><strong>{{ result.tar.data.qualification?.title }}</strong
              ><span>{{ result.tar.data.qualification?.field }}</span>
            </div>
            <div>
              <small>{{ t("Issued by") }}</small
              ><strong>{{ result.tar.data.issuer?.name }}</strong>
            </div>
            <div>
              <small>{{ t("Issued") }}</small
              ><strong>{{ result.tar.data.issuedAt }}</strong>
            </div>
          </div>
          <div class="proof">
            <div
              v-for="[label, value] in [
                [t('TAR identifier'), result.tar.id],
                [t('On-chain checksum'), result.onChainChecksum],
                [t('Recomputed checksum'), result.computedChecksum],
              ]"
              :key="label"
              class="proof-row"
            >
              <div>
                <small>{{ label }}</small
                ><code>{{ value }}</code>
              </div>
            </div>
          </div></template
        >
      </article>
    </div>
  </section>
</template>
