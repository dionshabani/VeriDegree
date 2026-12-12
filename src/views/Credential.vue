<script setup lang="ts">
import { onMounted, ref, computed } from "vue";
import { useRoute } from "vue-router";
import QRCode from "qrcode";
import { api, type CredentialRecord } from "../types";
import { session } from "../session";
import { t, language } from "../i18n";
const route = useRoute(),
  record = ref<CredentialRecord>(),
  error = ref(""),
  shares = ref<any[]>([]),
  token = ref(""),
  qr = ref(""),
  copied = ref(false),
  busy = ref(false),
  days = ref(30),
  reason = ref("");
const shareUrl = computed(() =>
  token.value ? `${location.origin}/verify/${token.value}` : "",
);
async function refresh() {
  shares.value = await api(`/api/credentials/${route.params.id}/shares`);
}
onMounted(async () => {
  try {
    const records = await api<CredentialRecord[]>("/api/credentials");
    record.value = records.find((c) => c.credentialId === route.params.id);
    if (!record.value) throw new Error("Credential not found");
    await refresh();
  } catch (e) {
    error.value = (e as Error).message;
  }
});
async function create() {
  busy.value = true;
  try {
    const result = await api<any>(
      `/api/credentials/${route.params.id}/shares`,
      { method: "POST", body: JSON.stringify({ days: days.value }) },
    );
    token.value = result.token;
    qr.value = await QRCode.toDataURL(shareUrl.value, {
      width: 220,
      margin: 1,
    });
    await refresh();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}
async function disable(id: string) {
  try {
    await api(`/api/credentials/${route.params.id}/shares/${id}/disable`, {
      method: "POST",
    });
    token.value = "";
    qr.value = "";
    await refresh();
  } catch (e) {
    error.value = (e as Error).message;
  }
}
async function copy() {
  try {
    await navigator.clipboard.writeText(shareUrl.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 1500);
  } catch {
    error.value =
      "Copy is unavailable in this browser. Select and copy the sharing link.";
  }
}
async function revoke() {
  busy.value = true;
  try {
    record.value = await api(`/api/credentials/${route.params.id}/revoke`, {
      method: "POST",
      body: JSON.stringify({ reason: reason.value }),
    });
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
    <p v-if="error" class="alert error" role="alert">{{ error }}</p>
    <template v-if="record"
      ><div class="page-head">
        <div>
          <div class="eyebrow">{{ record.credentialId }}</div>
          <h1>{{ record.payload.holder.name }}</h1>
          <p>
            {{ record.payload.qualification.title }} ·
            {{ record.payload.qualification.field }}
          </p>
        </div>
        <span class="status-pill" :class="record.status">{{
          t(record.status === "active" ? "Valid" : "Revoked")
        }}</span>
      </div>
      <div class="credential-layout">
        <div class="diploma">
          <div class="brand">VeriDegree</div>
          <div class="seal">VD</div>
          <p>{{ t("Awarded to") }}</p>
          <h2>{{ record.payload.holder.name }}</h2>
          <h3>{{ record.payload.qualification.title }}</h3>
          <strong>{{ record.payload.qualification.field }}</strong>
          <div class="diploma-meta">
            <div>
              <small>{{ t("Issued by") }}</small
              >{{ record.payload.issuer.name }}
            </div>
            <div>
              <small>{{ t("Graduation date") }}</small
              >{{ record.payload.graduatedAt }}
            </div>
            <div><small>ID</small>{{ record.credentialId }}</div>
          </div>
        </div>
        <div class="share-card">
          <h2>{{ t("Sharing & downloads") }}</h2>
          <p>{{ t("Share links expire and can be disabled at any time.") }}</p>
          <label
            >{{ t("Expires")
            }}<select v-model.number="days">
              <option :value="7">7 {{ t("days") }}</option>
              <option :value="30">30 {{ t("days") }}</option>
              <option :value="90">90 {{ t("days") }}</option>
            </select></label
          ><button class="button primary full" :disabled="busy" @click="create">
            {{ t("Create verification link") }}</button
          ><template v-if="token"
            ><img :src="qr" alt="Verification QR" /><input
              class="share-url"
              readonly
              :value="shareUrl"
              :aria-label="t('Verification link')"
            /><button class="button secondary full" @click="copy">
              {{ t(copied ? "Copied" : "Copy link") }}</button
            ><RouterLink
              class="button secondary full"
              :to="`/verify/${token}`"
              >{{ t("Open verifier") }}</RouterLink
            ><a
              class="button secondary full"
              :href="`/api/credentials/${record.credentialId}/certificate?token=${token}&lang=${language}`"
              >{{ t("Download PDF") }}</a
            ></template
          >
        </div>
      </div>
      <div class="panel">
        <div class="panel-head">
          <h2>{{ t("Sharing & downloads") }}</h2>
        </div>
        <div v-for="share in shares" :key="share.id" class="approval-row">
          <div>
            <code>{{ share.id.slice(0, 8) }}</code>
            <p>
              {{ t("Expires") }}
              {{ new Date(share.expiresAt).toLocaleDateString() }}
            </p>
          </div>
          <span v-if="share.disabled">{{ t("Disabled") }}</span
          ><button v-else class="button secondary" @click="disable(share.id)">
            {{ t("Disable link") }}
          </button>
        </div>
      </div>
      <div class="panel record-details">
        <div class="panel-head">
          <h2>{{ t("Registry evidence") }}</h2>
        </div>
        <dl>
          <div>
            <dt>{{ t("TAR identifier") }}</dt>
            <dd class="mono">{{ record.tarId }}</dd>
          </div>
          <div>
            <dt>{{ t("On-chain checksum") }}</dt>
            <dd class="mono">{{ record.checksum }}</dd>
          </div>
          <div>
            <dt>{{ t("Version") }}</dt>
            <dd>{{ record.version }}</dd>
          </div>
        </dl>
      </div>
      <form
        v-if="session.user?.role === 'issuer' && record.status === 'active'"
        class="form-card"
        @submit.prevent="revoke"
      >
        <label
          >{{ t("Reason for revocation")
          }}<input
            v-model="reason"
            required
            minlength="3"
            maxlength="240" /></label
        ><button class="button danger" :disabled="busy">
          {{ t("Revoke credential") }}
        </button>
      </form></template
    >
  </section>
</template>
