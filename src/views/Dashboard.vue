<script setup lang="ts">
import { onMounted, ref, computed, reactive } from "vue";
import { Plus, Search, GraduationCap } from "lucide-vue-next";
import { api, type CredentialRecord } from "../types";
import { session } from "../session";
import { t } from "../i18n";
const records = ref<CredentialRecord[]>([]),
  error = ref(""),
  query = ref(""),
  issuers = ref<any[]>([]),
  loading = ref(true);
const showAdd = ref(false),
  creating = ref(false),
  created = ref<any>(null),
  changing = ref("");
const issuerForm = reactive({ name: "", email: "", institution: "" });
async function addIssuer() {
  creating.value = true;
  error.value = "";
  created.value = null;
  try {
    created.value = await api("/api/admin/issuers", {
      method: "POST",
      body: JSON.stringify(issuerForm),
    });
    Object.assign(issuerForm, { name: "", email: "", institution: "" });
    showAdd.value = false;
    await load();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    creating.value = false;
  }
}
const filtered = computed(() =>
  records.value.filter((r) =>
    `${r.payload.holder.name} ${r.credentialId} ${r.payload.qualification.title}`
      .toLowerCase()
      .includes(query.value.toLowerCase()),
  ),
);
async function load() {
  try {
    if (session.user?.role === "admin")
      issuers.value = await api("/api/admin/issuers");
    else records.value = await api("/api/credentials");
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    loading.value = false;
  }
}
async function approve(user: any) {
  changing.value = user.id;
  error.value = "";
  try {
    await api(`/api/admin/issuers/${user.id}`, {
      method: "POST",
      body: JSON.stringify({ approved: !user.approved }),
    });
    await load();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    changing.value = "";
  }
}
onMounted(load);
</script>
<template>
  <section class="page">
    <div class="eyebrow">
      {{
        t(
          session.user?.role === "student"
            ? "Student access"
            : session.user?.role === "admin"
              ? "Administrator"
              : "University issuer",
        )
      }}
    </div>
    <div class="page-head">
      <div>
        <h1>
          {{
            t(
              session.user?.role === "student"
                ? "My credentials"
                : session.user?.role === "admin"
                  ? "Issuer approvals"
                  : "Credential registry",
            )
          }}
        </h1>
        <p>
          {{
            t(
              session.user?.role === "student"
                ? "Access your credentials and manage who can verify them."
                : "Only approved university staff can issue credentials.",
            )
          }}
        </p>
      </div>
      <RouterLink
        v-if="session.user?.role === 'issuer' && session.user.approved"
        to="/issue"
        class="button primary"
        ><Plus />{{ t("Issue credential") }}</RouterLink
      >
      <button
        v-if="session.user?.role === 'admin'"
        class="button primary"
        @click="
          showAdd = !showAdd;
          created = null;
        "
      >
        <Plus />{{ t("Add issuer") }}
      </button>
    </div>
    <div v-if="error" class="alert error" role="alert">{{ error }}</div>
    <form
      v-if="session.user?.role === 'admin' && showAdd"
      class="form-card"
      @submit.prevent="addIssuer"
    >
      <h2>{{ t("Add certificate issuer") }}</h2>
      <p>
        {{
          t(
            "New issuers start pending approval. Verify their authority before approving.",
          )
        }}
      </p>
      <div class="form-grid">
        <label
          >{{ t("Full name")
          }}<input
            v-model="issuerForm.name"
            required
            minlength="2"
            maxlength="120"
            autocomplete="name" /></label
        ><label
          >{{ t("Email")
          }}<input
            v-model="issuerForm.email"
            required
            type="email"
            maxlength="254"
            autocomplete="email" /></label
        ><label class="span-2"
          >{{ t("Institution")
          }}<input
            v-model="issuerForm.institution"
            required
            minlength="2"
            maxlength="160"
            placeholder="University or certification organization"
        /></label>
      </div>
      <p>
        {{
          t(
            session.mode === "local-demo"
              ? "A secure local password will be shown once after creation."
              : "An account invitation will be sent to this email address.",
          )
        }}
      </p>
      <div class="form-actions">
        <button
          type="button"
          class="button secondary"
          :disabled="creating"
          @click="showAdd = false"
        >
          {{ t("Cancel") }}</button
        ><button class="button primary" :disabled="creating">
          {{ t(creating ? "Creating issuer…" : "Create issuer") }}
        </button>
      </div>
    </form>
    <section
      v-if="session.user?.role === 'admin' && created"
      class="form-card"
      aria-live="polite"
    >
      <h2>{{ t("Issuer created") }}</h2>
      <p>
        {{ created.user.email }} · {{ created.user.institution }} ·
        {{ t("Pending approval") }}
      </p>
      <template v-if="created.password"
        ><p>
          {{
            t(
              "Save these sign-in details now. The password will not be shown again.",
            )
          }}
        </p>
        <div class="form-grid">
          <label
            >{{ t("Email")
            }}<input :value="created.user.email" readonly /></label
          ><label
            >{{ t("Initial password")
            }}<input :value="created.password" readonly autocomplete="off"
          /></label></div
      ></template>
      <p v-else>
        {{
          t(
            "Invitation sent. The issuer can set a password using the email link.",
          )
        }}
      </p>
      <button class="button secondary" @click="created = null">
        {{ t("Dismiss") }}
      </button>
    </section>
    <div
      v-if="session.user?.role === 'issuer' && !session.user.approved"
      class="alert error"
    >
      {{ t("Pending approval") }}
    </div>
    <div class="stats" v-if="session.user?.role !== 'admin'">
      <article>
        <span class="stat-icon green"><GraduationCap /></span>
        <div>
          <small>{{ t("My credentials") }}</small
          ><strong>{{ records.length }}</strong>
        </div>
      </article>
      <article>
        <div>
          <small>{{ t("Valid") }}</small
          ><strong>{{
            records.filter((r) => r.status === "active").length
          }}</strong>
        </div>
      </article>
      <article>
        <div>
          <small>{{ t("Revoked") }}</small
          ><strong>{{
            records.filter((r) => r.status === "revoked").length
          }}</strong>
        </div>
      </article>
    </div>
    <div class="panel" v-if="session.user?.role === 'admin'">
      <div class="panel-head">
        <h2>{{ t("Issuer approvals") }}</h2>
      </div>
      <div v-for="user in issuers" :key="user.id" class="approval-row">
        <div>
          <strong>{{ user.institution }}</strong>
          <p>{{ user.name ? user.name + " · " : "" }}{{ user.email }}</p>
        </div>
        <span>{{ t(user.approved ? "Approved" : "Pending approval") }}</span
        ><button
          class="button secondary"
          :disabled="!!changing"
          @click="approve(user)"
        >
          {{ t(user.approved ? "Suspend" : "Approve") }}
        </button>
      </div>
    </div>
    <div v-else class="panel">
      <div class="panel-head">
        <h2>{{ t("My credentials") }}</h2>
        <label class="search"
          ><Search /><input
            v-model="query"
            :placeholder="t('Search credentials')"
        /></label>
      </div>
      <div v-if="loading" class="empty">…</div>
      <div v-else-if="!filtered.length" class="empty">
        <GraduationCap />
        <h3>{{ t("No credentials yet") }}</h3>
      </div>
      <div v-else class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>{{ t("Graduate") }}</th>
              <th>{{ t("Qualification") }}</th>
              <th>{{ t("Status") }}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="record in filtered" :key="record.credentialId">
              <td class="mono">{{ record.credentialId }}</td>
              <td>{{ record.payload.holder.name }}</td>
              <td>
                {{ record.payload.qualification.title
                }}<small>{{ record.payload.qualification.field }}</small>
              </td>
              <td>
                <span class="status-pill" :class="record.status">{{
                  t(record.status === "active" ? "Valid" : "Revoked")
                }}</span>
              </td>
              <td>
                <RouterLink
                  :to="`/credentials/${record.credentialId}`"
                  class="button secondary"
                  >{{ t("View") }}</RouterLink
                >
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
