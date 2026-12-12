<script setup lang="ts">
import { ref, reactive, computed, onMounted } from "vue";
import {
  ShieldCheck,
  Fingerprint,
  FileCheck2,
  FlaskConical,
  Upload,
  Check,
  X,
  Copy,
  ExternalLink,
  LoaderCircle,
  Award,
  RotateCcw,
  Ban,
} from "lucide-vue-next";
import { api } from "../types";
import { session, loadSession } from "../session";
import { language, setLanguage } from "../i18n";
import "./demo.css";

const stage = ref(0),
  busy = ref(""),
  error = ref(""),
  run = ref<any>(null),
  proof = ref<any>(null),
  comparison = ref<any>(null),
  fileResult = ref<any>(null),
  copied = ref(false),
  fileName = ref(""),
  dragging = ref(false);
const candidate = reactive({ name: "", degree: "", graduationDate: "" });
const events = ref<{ time: string; message: string }[]>([]);
const canIssue = computed(
  () => session.user?.role === "issuer" && session.user.approved,
);
const changed = computed(
  () =>
    run.value &&
    (candidate.name !== run.value.record.payload.holder.name ||
      candidate.degree !== run.value.record.payload.qualification.title ||
      candidate.graduationDate !== run.value.record.payload.graduatedAt),
);
const revoked = computed(() => proof.value?.outcome === "revoked");
const validityLabel = computed(() => !proof.value ? 'Not checked yet' : proof.value.outcome === 'valid' ? 'Valid' : proof.value.outcome === 'revoked' ? 'Revoked' : proof.value.outcome === 'tampered' ? 'Proof mismatch' : 'Service unavailable');
const shareUrl = computed(() =>
  run.value ? `${location.origin}/verify/${run.value.token}` : "",
);
const activeStep = computed(
  () =>
    [
      "Issue a credential",
      "Try to alter it",
      "Verify the PDF",
      "Withdraw the award",
    ][stage.value],
);
const sq: Record<string, string> = {
  "The Diploma Fraud Challenge": "Sfida kundër falsifikimit të diplomave",
  "Change the diploma.": "Ndrysho diplomën.",
  "Try to change the truth.": "Provo të ndryshosh të vërtetën.",
  "A real credential. A real blockchain. Your attempt to break the proof.":
    "Një kredencial real. Një blockchain real. Provo ta ndryshosh dëshminë.",
  "Issue a credential": "Lësho një kredencial",
  "Try to alter it": "Provo ta ndryshosh",
  "Verify the PDF": "Verifiko PDF-në",
  "Withdraw the award": "Revoko diplomën",
  "Start the live demo": "Fillo demonstrimin",
  "Use local demo issuer": "Përdor lëshuesin demo",
  "Open workspace": "Hap hapësirën",
  "Sign in as an issuer": "Hyr si lëshues",
  "Fictional graduate · demonstration only":
    "Student imagjinar · vetëm demonstrim",
  "Deploying two real TAR contracts…":
    "Duke regjistruar dy kontrata reale TAR…",
  "Original credential": "Kredenciali origjinal",
  "Your modified copy": "Kopja jote e ndryshuar",
  "Graduate name": "Emri i të diplomuarit",
  Qualification: "Kualifikimi",
  "Graduation date": "Data e diplomimit",
  "Verify both copies": "Verifiko të dyja kopjet",
  "Restore original": "Rikthe origjinalin",
  "Tampering detected": "Ndryshimi u zbulua",
  "No changes detected": "Nuk u zbuluan ndryshime",
  "Registered checksum": "Kontrolli i regjistruar",
  "Submitted checksum": "Kontrolli i dorëzuar",
  "Fields changed": "Fushat e ndryshuara",
  "Continue to file verification": "Vazhdo te verifikimi i skedarit",
  "Download original PDF": "Shkarko PDF-në origjinale",
  "Download modified copy": "Shkarko kopjen e ndryshuar",
  "Check original file": "Kontrollo origjinalin",
  "Check modified file": "Kontrollo skedarin e ndryshuar",
  "Drop a PDF here": "Vendos një PDF këtu",
  "or choose a file · maximum 2 MB": "ose zgjidh një skedar · maksimumi 2 MB",
  "Exact file match": "Skedari përputhet saktësisht",
  "Different file": "Skedar i ndryshëm",
  "File SHA-256": "SHA-256 i skedarit",
  "Anchored file SHA-256": "SHA-256 i regjistruar",
  "Copy employer link": "Kopjo lidhjen e punëdhënësit",
  Copied: "U kopjua",
  "Open employer view": "Hap pamjen e punëdhënësit",
  "Continue to revocation": "Vazhdo te revokimi",
  "Revoke this demo credential": "Revoko këtë kredencial demo",
  "Credential revoked": "Kredenciali u revokua",
  "Refresh current status": "Rifresko statusin",
  "Create a fresh demonstration": "Krijo një demonstrim të ri",
  "Live evidence": "Dëshmia në kohë reale",
  "Issuer authority": "Autoriteti i lëshuesit",
  "Document integrity": "Integriteti i dokumentit",
  "Current validity": "Vlefshmëria aktuale",
  "Approved demo issuer": "Lëshues demo i miratuar",
  "Proof matches contract": "Dëshmia përputhet me kontratën",
  Valid: "I vlefshëm",
  Revoked: "I revokuar",
  "Preparing…": "Duke përgatitur…",
  "Verifying…": "Duke verifikuar…",
  "Revoking…": "Duke revokuar…",
  "Not checked yet": "Ende i pakontrolluar",
  "Inspect the actual evidence": "Shiko dëshminë reale",
};
const c = (s: string) => (language.value === "sq" ? sq[s] || s : s);
function log(message: string) {
  events.value.unshift({
    time: new Date().toLocaleTimeString("en-GB"),
    message,
  });
}
function endpoint(suffix = "") {
  return `/api/demo/${run.value.record.credentialId}${suffix}?token=${run.value.token}`;
}
function resetCandidate() {
  if (!run.value) return;
  Object.assign(candidate, {
    name: run.value.record.payload.holder.name,
    degree: run.value.record.payload.qualification.title,
    graduationDate: run.value.record.payload.graduatedAt,
  });
  comparison.value = null;
}
async function asIssuer() {
  busy.value = "login";
  error.value = "";
  try {
    await api("/api/login", {
      method: "POST",
      body: JSON.stringify({
        email: "issuer@veridegree.local",
        password: "VeriDegreeDemo2026!",
      }),
    });
    await loadSession();
    await start();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = "";
  }
}
async function start() {
  busy.value = "start";
  error.value = "";
  try {
    const result = await api<any>("/api/demo/start", { method: "POST" });
    run.value = result;
    sessionStorage.setItem(
      "vd-jury-run",
      JSON.stringify({
        record: { credentialId: result.record.credentialId },
        token: result.token,
      }),
    );
    events.value = [];
    comparison.value = null;
    fileResult.value = null;
    stage.value = 1;
    resetCandidate();
    log(`Credential registered: ${result.record.tarId}`);
    log(`PDF fingerprint anchored: ${result.record.document.tarId}`);
    await refresh();
  } catch (e) {
    error.value =
      (e as Error).message +
      " If issuance timed out, inspect the workspace before creating another run.";
  } finally {
    busy.value = "";
  }
}
async function refresh() {
  if (!run.value) return;
  proof.value = null;
  const result = await api<any>(endpoint());
  proof.value = result;
  run.value.record = result.record;
  log(
    `Latest Registry version ${result.record.version}: ${result.outcome.toUpperCase()}. Contract checksum read via eth_call.`,
  );
}
async function check() {
  busy.value = "compare";
  error.value = "";
  try {
    comparison.value = await api<any>(endpoint("/compare"), {
      method: "POST",
      body: JSON.stringify({ candidate }),
    });
    await refresh();
    log(
      `Candidate comparison: ${comparison.value.outcome.toUpperCase()}; ${comparison.value.differences.length} field(s) changed.`,
    );
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = "";
  }
}
async function verifyBytes(bytes: Blob, name: string) {
  busy.value = "file";
  error.value = "";
  fileResult.value = null;
  fileName.value = name;
  try {
    const response = await fetch(endpoint("/verify-file"), {
      method: "POST",
      headers: { "Content-Type": "application/pdf" },
      body: bytes,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message);
    fileResult.value = data;
    log(
      `PDF check: ${data.fileOutcome.toUpperCase()}; credential ${data.credentialOutcome.toUpperCase()}.`,
    );
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = "";
  }
}
async function sample(altered: boolean) {
  try {
    const response = await fetch(
      endpoint("/document") + (altered ? "&altered=1" : ""),
    );
    if (!response.ok) throw new Error("Document unavailable");
    await verifyBytes(
      await response.blob(),
      altered ? "modified-copy.pdf" : "issued-original.pdf",
    );
  } catch (e) {
    error.value = (e as Error).message;
  }
}
async function upload(file?: File) {
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    error.value = "Choose a PDF smaller than 2 MB.";
    return;
  }
  await verifyBytes(file, file.name);
}
function drop(event: DragEvent) {
  dragging.value = false;
  if (!busy.value) upload(event.dataTransfer?.files[0]);
}
async function copy() {
  await navigator.clipboard.writeText(shareUrl.value);
  copied.value = true;
  setTimeout(() => (copied.value = false), 1600);
}
async function revoke() {
  busy.value = "revoke";
  error.value = "";
  try {
    await api(`/api/credentials/${run.value.record.credentialId}/revoke`, {
      method: "POST",
      body: JSON.stringify({
        reason: "Demonstration: award withdrawn by issuer during jury demo.",
      }),
    });
    await refresh();
    log(
      "Revocation anchored as a new TAR version. Original version is retained.",
    );
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = "";
  }
}
async function refreshButton() {
  busy.value = "refresh";
  try {
    await refresh();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = "";
  }
}
onMounted(async () => {
  try {
    const saved = sessionStorage.getItem("vd-jury-run");
    if (saved) {
      run.value = JSON.parse(saved);
      await refresh();
      resetCandidate();
      stage.value = 1;
    }
  } catch {
    run.value = null;
    sessionStorage.removeItem("vd-jury-run");
  }
});
</script>

<template>
  <div class="jury-demo">
    <header class="jury-header">
      <RouterLink to="/" class="brand"
        ><span class="brand-mark"><Award /></span>VeriDegree</RouterLink
      >
      <div class="jury-header-right">
        <span class="demo-label"><FlaskConical /> Live demonstration</span
        ><button
          class="jury-language"
          @click="setLanguage(language === 'en' ? 'sq' : 'en')"
        >
          {{ language === "en" ? "Shqip" : "English" }}</button
        ><RouterLink to="/">{{ c("Open workspace") }}</RouterLink>
      </div>
    </header>
    <main class="jury-main">
      <section class="jury-intro">
        <div>
          <div class="jury-kicker">BLOCKJUMP 2026 / CHALLENGE 01</div>
          <h1>
            {{ c("Change the diploma.") }}<br /><span>{{
              c("Try to change the truth.")
            }}</span>
          </h1>
          <p>
            {{
              c(
                "A real credential. A real blockchain. Your attempt to break the proof.",
              )
            }}
          </p>
        </div>
        <div class="jury-disclosure">
          <span class="jury-emblem"><Fingerprint /></span
          ><strong>{{ c("The Diploma Fraud Challenge") }}</strong>
          <p>{{ c("Fictional graduate · demonstration only") }}</p>
          <small v-if="run"
            >{{
              run.record.tarId.includes("31337")
                ? "Local Ethereum development chain · 31337"
                : "Connected EVM network"
            }}<br />{{ run.record.credentialId }}</small
          ><small v-else
            >Compellio Registry + direct contract verification</small
          >
        </div>
      </section>
      <p v-if="error" class="jury-error" role="alert">{{ error }}</p>
      <nav class="jury-stages" aria-label="Demo steps">
        <button
          v-for="(label, index) in [
            'Issue a credential',
            'Try to alter it',
            'Verify the PDF',
            'Withdraw the award',
          ]"
          :key="label"
          :class="{ selected: stage === index, complete: run && index < stage }"
          :disabled="!!busy || (!run && index > 0)"
          @click="stage = index"
        >
          <span
            ><Check v-if="run && index < stage" /><template v-else>{{
              index + 1
            }}</template></span
          >{{ c(label) }}
        </button>
      </nav>
      <div class="jury-layout">
        <section class="jury-stage">
          <div class="jury-stage-heading">
            <div>
              <div class="jury-kicker">
                {{ c("The Diploma Fraud Challenge") }}
              </div>
              <h2>{{ c(activeStep) }}</h2>
            </div>
            <span
              v-if="run"
              class="jury-state"
              :class="revoked ? 'withdrawn' : ''"
              >{{ c(validityLabel) }}</span
            >
          </div>

          <div v-if="stage === 0" class="jury-issue">
            <div class="jury-preview">
              <span>VERIDEGREE / DEMONSTRATION</span>
              <h3>Arta Krasniqi</h3>
              <p>Fictional graduate</p>
              <hr />
              <strong>Bachelor of Science</strong>
              <p>Computer Science · 15 July 2026</p>
              <small>No real academic award is represented.</small>
            </div>
            <div>
              <h3>One award. Two proofs.</h3>
              <p>
                Issue a demonstration credential through Compellio, then
                register the exact PDF fingerprint in a second TAR. Both proofs
                are anchored on the connected blockchain.
              </p>
              <ul>
                <li><Check /> Approved issuer account</li>
                <li><Check /> Persisted credential and PDF</li>
                <li><Check /> Live checks against contract storage</li>
              </ul>
              <button
                v-if="canIssue"
                class="jury-button"
                :disabled="!!busy"
                @click="start"
              >
                <LoaderCircle v-if="busy" class="spin" />{{
                  c(
                    busy === "start"
                      ? "Deploying two real TAR contracts…"
                      : "Start the live demo",
                  )
                }}</button
              ><button
                v-else-if="session.mode === 'local-demo'"
                class="jury-button"
                :disabled="!!busy"
                @click="asIssuer"
              >
                {{ c(busy ? "Preparing…" : "Use local demo issuer") }}</button
              ><RouterLink v-else to="/login" class="jury-button">{{
                c("Sign in as an issuer")
              }}</RouterLink>
              <p class="jury-fine">
                A new run creates new demonstration records. Existing records
                remain unchanged.
              </p>
            </div>
          </div>

          <template v-if="stage === 1 && run"
            ><p class="jury-lead">
              Change a name, upgrade the qualification, or alter a date. The
              registered original stays untouched.
            </p>
            <div class="jury-comparison">
              <article class="jury-original">
                <div class="jury-card-label">
                  <ShieldCheck />{{ c("Original credential") }}
                </div>
                <label
                  >{{ c("Graduate name")
                  }}<strong>{{ run.record.payload.holder.name }}</strong></label
                ><label
                  >{{ c("Qualification")
                  }}<strong>{{
                    run.record.payload.qualification.title
                  }}</strong></label
                ><label
                  >{{ c("Graduation date")
                  }}<strong>{{ run.record.payload.graduatedAt }}</strong></label
                >
                <div class="jury-card-foot">
                  <Check />Recorded by the issuer
                </div>
              </article>
              <form class="jury-candidate" @submit.prevent="check">
                <div class="jury-card-label">
                  <Fingerprint />{{ c("Your modified copy") }}
                </div>
                <label
                  :class="{
                    edited: candidate.name !== run.record.payload.holder.name,
                  }"
                  >{{ c("Graduate name")
                  }}<input
                    v-model="candidate.name"
                    maxlength="120"
                    required
                    @input="comparison = null" /></label
                ><label
                  :class="{
                    edited:
                      candidate.degree !==
                      run.record.payload.qualification.title,
                  }"
                  >{{ c("Qualification")
                  }}<input
                    v-model="candidate.degree"
                    maxlength="160"
                    required
                    @input="comparison = null" /></label
                ><label
                  :class="{
                    edited:
                      candidate.graduationDate !==
                      run.record.payload.graduatedAt,
                  }"
                  >{{ c("Graduation date")
                  }}<input
                    v-model="candidate.graduationDate"
                    type="date"
                    required
                    @input="comparison = null"
                /></label>
                <div class="jury-compare-actions">
                  <button class="jury-button" :disabled="!!busy">
                    <LoaderCircle v-if="busy === 'compare'" class="spin" />{{
                      c(
                        busy === "compare"
                          ? "Verifying…"
                          : "Verify both copies",
                      )
                    }}</button
                  ><button
                    type="button"
                    class="jury-text-button"
                    :disabled="!!busy"
                    @click="resetCandidate"
                  >
                    <RotateCcw />{{ c("Restore original") }}
                  </button>
                </div>
              </form>
            </div>
            <section
              v-if="comparison"
              class="jury-verdict"
              :class="comparison.outcome === 'tampered' ? 'bad' : 'good'"
              aria-live="polite"
            >
              <div class="jury-verdict-title">
                <X v-if="comparison.outcome === 'tampered'" /><ShieldCheck
                  v-else
                />
                <h3>
                  {{
                    c(
                      comparison.outcome === "tampered"
                        ? "Tampering detected"
                        : "No changes detected",
                    )
                  }}
                </h3>
              </div>
              <p v-if="comparison.outcome === 'tampered'">
                The submitted copy produces a different fingerprint. The
                blockchain proof still matches the original.
              </p>
              <p v-else>
                The submitted values match the registered record. Current
                credential status: {{ comparison.originalOutcome }}.
              </p>
              <div
                v-if="comparison.differences.length"
                class="jury-differences"
              >
                <div v-for="diff in comparison.differences" :key="diff.field">
                  <strong>{{ c(diff.field) }}</strong
                  ><del>{{ diff.original }}</del
                  ><ins>{{ diff.submitted }}</ins>
                </div>
              </div>
              <dl class="jury-hashes">
                <div>
                  <dt>{{ c("Registered checksum") }}</dt>
                  <dd>{{ comparison.onChainChecksum }}</dd>
                </div>
                <div>
                  <dt>{{ c("Submitted checksum") }}</dt>
                  <dd>{{ comparison.candidateChecksum }}</dd>
                </div>
              </dl>
            </section>
            <p v-else class="jury-hint">
              {{
                changed
                  ? "Changes are ready. Verify both copies to test them against the contract."
                  : "The copies currently match. Change a field to challenge the proof."
              }}
            </p>
            <button
              class="jury-button secondary"
              :disabled="!!busy"
              @click="stage = 2"
            >
              {{ c("Continue to file verification") }}
            </button></template
          >

          <template v-if="stage === 2 && run"
            ><p class="jury-lead">
              Does the PDF match the university’s issued file? Verify the exact
              bytes against the document proof on-chain.
            </p>
            <div class="jury-file-actions">
              <a :href="endpoint('/document')" class="jury-button secondary">{{
                c("Download original PDF")
              }}</a
              ><a
                :href="endpoint('/document') + '&altered=1'"
                class="jury-text-button"
                >{{ c("Download modified copy") }}</a
              >
            </div>
            <label
              class="jury-dropzone"
              :class="{ dragging }"
              @dragover.prevent="dragging = true"
              @dragleave.prevent="dragging = false"
              @drop.prevent="drop"
              ><Upload /><strong>{{ c("Drop a PDF here") }}</strong
              ><span>{{ c("or choose a file · maximum 2 MB") }}</span
              ><input
                type="file"
                accept="application/pdf,.pdf"
                :disabled="!!busy"
                @change="
                  upload(($event.target as HTMLInputElement).files?.[0])
                "
            /></label>
            <div class="jury-sample-actions">
              <span>Or test the prepared files:</span
              ><button
                class="jury-button secondary"
                :disabled="!!busy"
                @click="sample(false)"
              >
                {{ c("Check original file") }}</button
              ><button
                class="jury-button secondary"
                :disabled="!!busy"
                @click="sample(true)"
              >
                {{ c("Check modified file") }}
              </button>
            </div>
            <p v-if="busy === 'file'" aria-live="polite">
              {{ c("Verifying…") }}
            </p>
            <section
              v-if="fileResult"
              class="jury-verdict"
              :class="fileResult.fileOutcome === 'exact_match' ? 'good' : 'bad'"
              aria-live="polite"
            >
              <div class="jury-verdict-title">
                <FileCheck2 />
                <h3>
                  {{
                    c(
                      fileResult.fileOutcome === "exact_match"
                        ? "Exact file match"
                        : fileResult.fileOutcome === "different_file"
                          ? "Different file"
                          : "Document proof invalid",
                    )
                  }}
                </h3>
              </div>
              <p>
                {{ fileName }} ·
                {{ fileResult.byteLength.toLocaleString() }} bytes
              </p>
              <p v-if="fileResult.fileOutcome === 'different_file'">
                This file differs from the issued PDF. A mismatch identifies
                different bytes; it does not by itself prove fraud.
              </p>
              <p v-else>
                Current credential status:
                <strong>{{ fileResult.credentialOutcome }}</strong
                >. File integrity and award validity are checked separately.
              </p>
              <dl class="jury-hashes">
                <div>
                  <dt>{{ c("Anchored file SHA-256") }}</dt>
                  <dd>{{ fileResult.registeredHash }}</dd>
                </div>
                <div>
                  <dt>{{ c("File SHA-256") }}</dt>
                  <dd>{{ fileResult.uploadedHash }}</dd>
                </div>
              </dl>
            </section>
            <p class="jury-fine">
              The prepared modified PDF has a labeled comment appended. It looks
              the same in a viewer but has different bytes. The name/date
              challenge in the previous step demonstrates changed credential
              content.
            </p>
            <button
              class="jury-button secondary"
              :disabled="!!busy"
              @click="stage = 3"
            >
              {{ c("Continue to revocation") }}
            </button></template
          >

          <template v-if="stage === 3 && run"
            ><div class="jury-revoke">
              <span class="jury-revoke-icon"><Ban /></span>
              <h3>
                {{
                  c(
                    revoked
                      ? "Credential revoked"
                      : "An authentic record can still be withdrawn.",
                  )
                }}
              </h3>
              <p>
                The issuer can revoke this fictional award. The Registry adds a
                new version, keeps the earlier proof, and the employer sees the
                latest status.
              </p>
              <button
                v-if="!revoked && canIssue"
                class="jury-button danger"
                :disabled="!!busy"
                @click="revoke"
              >
                <LoaderCircle v-if="busy === 'revoke'" class="spin" />{{
                  c(
                    busy === "revoke"
                      ? "Revoking…"
                      : "Revoke this demo credential",
                  )
                }}
              </button>
              <p v-else-if="!revoked">
                Sign in as the issuing university to revoke this demonstration.
              </p>
              <div v-if="revoked" class="jury-verdict bad">
                <strong
                  >{{ c("Revoked") }} · Registry version
                  {{ run.record.version }}</strong
                >
                <p>
                  The checksum can still match perfectly. The award is no longer
                  valid.
                </p>
              </div>
              <div class="jury-employer-actions">
                <RouterLink
                  :to="`/verify/${run.token}`"
                  target="_blank"
                  class="jury-button secondary"
                  ><ExternalLink />{{ c("Open employer view") }}</RouterLink
                ><button class="jury-text-button" @click="copy">
                  <Copy />{{ c(copied ? "Copied" : "Copy employer link") }}
                </button>
              </div>
              <button
                class="jury-text-button"
                :disabled="!!busy"
                @click="refreshButton"
              >
                {{ c("Refresh current status") }}
              </button>
            </div>
            <button
              v-if="canIssue"
              class="jury-button secondary"
              :disabled="!!busy"
              @click="start"
            >
              {{ c("Create a fresh demonstration") }}
            </button></template
          >
        </section>

        <aside class="jury-evidence">
          <div class="jury-kicker">{{ c("Live evidence") }}</div>
          <h2>Three questions.<br />One clear answer.</h2>
          <div class="jury-trust-check">
            <ShieldCheck />
            <div>
              <strong>{{ c("Issuer authority") }}</strong
              ><span>{{
                proof?.issuerApprovedAtIssue ? c("Approved demo issuer") : c("Not checked yet")
              }}</span
              ><small
                >Platform approval at issuance; not accreditation or identity
                proof from the blockchain.</small
              >
            </div>
          </div>
          <div class="jury-trust-check">
            <Fingerprint />
            <div>
              <strong>{{ c("Document integrity") }}</strong
              ><span>{{
                proof
                  ? c(
                      proof.outcome === "tampered"
                        ? "Proof mismatch"
                        : "Proof matches contract",
                    )
                  : c("Not checked yet")
              }}</span
              ><small
                >JCS + SHA-256 compared with getChecksum on the TAR
                contract.</small
              >
            </div>
          </div>
          <div class="jury-trust-check" :class="{ revoked }">
            <FileCheck2 />
            <div>
              <strong>{{ c("Current validity") }}</strong
              ><span>{{
                c(validityLabel)
              }}</span
              ><small
                >The latest record determines whether the award remains
                valid.</small
              >
            </div>
          </div>
          <details v-if="run" class="jury-technical">
            <summary>{{ c("Inspect the actual evidence") }}</summary>
            <dl>
              <dt>Credential TAR</dt>
              <dd>{{ run.record.tarId }}</dd>
              <dt>PDF proof TAR</dt>
              <dd>{{ run.record.document?.tarId }}</dd>
              <dt>Contract checksum</dt>
              <dd>{{ proof?.onChainChecksum }}</dd>
              <dt>Latest Registry version</dt>
              <dd>{{ run.record.version }}</dd>
            </dl>
          </details>
          <div class="jury-ledger">
            <h3>Live activity</h3>
            <p v-if="!events.length">
              Evidence appears as each operation completes.
            </p>
            <div v-for="(event, index) in events.slice(0, 6)" :key="index">
              <time>{{ event.time }}</time>
              <p>{{ event.message }}</p>
            </div>
          </div>
        </aside>
      </div>
      <footer class="jury-footer">
        <span>VeriDegree · proposed Kosovo university pilot</span
        ><span
          >Fictional records. Real Registry calls. Real contract proofs.</span
        >
      </footer>
    </main>
  </div>
</template>
