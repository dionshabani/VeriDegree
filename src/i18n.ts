import { ref } from "vue";
export const language = ref(
  localStorage.getItem("vd-language") === "sq" ? "sq" : "en",
);
export function setLanguage(value: string) {
  language.value = value;
  localStorage.setItem("vd-language", value);
  document.documentElement.lang = value;
}
const sq: Record<string, string> = {
  "Add issuer": "Shto lëshues",
  "Add certificate issuer": "Shto lëshues certifikatash",
  "Full name": "Emri i plotë",
  Institution: "Institucioni",
  "New issuers start pending approval. Verify their authority before approving.":
    "Lëshuesit e rinj presin miratimin. Verifiko autoritetin e tyre para miratimit.",
  "A secure local password will be shown once after creation.":
    "Një fjalëkalim i sigurt lokal do të shfaqet vetëm një herë pas krijimit.",
  "An account invitation will be sent to this email address.":
    "Një ftesë për llogari do të dërgohet në këtë adresë emaili.",
  "Creating issuer…": "Duke krijuar lëshuesin…",
  "Create issuer": "Krijo lëshues",
  "Issuer created": "Lëshuesi u krijua",
  "Save these sign-in details now. The password will not be shown again.":
    "Ruaji këto të dhëna tani. Fjalëkalimi nuk do të shfaqet përsëri.",
  "Initial password": "Fjalëkalimi fillestar",
  "Invitation sent. The issuer can set a password using the email link.":
    "Ftesa u dërgua. Lëshuesi mund të vendosë fjalëkalimin përmes lidhjes në email.",
  Dismiss: "Mbyll",
  "Set your password": "Vendos fjalëkalimin",
  "Confirm password": "Konfirmo fjalëkalimin",
  "Activate account": "Aktivizo llogarinë",
  Overview: "Përmbledhje",
  "Issue credential": "Lësho kredencial",
  "Verify credential": "Verifiko kredencialin",
  "Sign in": "Hyr",
  "Sign out": "Dil",
  "My credentials": "Kredencialet e mia",
  "Issuer approvals": "Miratimi i lëshuesve",
  "Credential registry": "Regjistri i kredencialeve",
  "Search credentials": "Kërko kredenciale",
  "No credentials yet": "Ende nuk ka kredenciale",
  Graduate: "I diplomuari",
  Qualification: "Kualifikimi",
  Status: "Statusi",
  Issued: "Lëshuar",
  Valid: "I vlefshëm",
  Revoked: "I revokuar",
  Tampered: "I ndryshuar",
  "Not found": "Nuk u gjet",
  "Service unavailable": "Shërbimi nuk është i disponueshëm",
  Email: "Emaili",
  Password: "Fjalëkalimi",
  Student: "Student",
  "University issuer": "Lëshues universitar",
  Administrator: "Administrator",
  Continue: "Vazhdo",
  "Local demonstration": "Demonstrim lokal",
  "Choose a demo account": "Zgjidh një llogari demo",
  "Access your credentials and manage who can verify them.":
    "Shiko kredencialet dhe menaxho kush mund t’i verifikojë.",
  "Only approved university staff can issue credentials.":
    "Vetëm stafi i miratuar universitar mund të lëshojë kredenciale.",
  "No account? Contact your university registrar to arrange access.":
    "Pa llogari? Kontakto zyrën e studentëve për qasje.",
  Approve: "Mirato",
  Suspend: "Pezullo",
  Approved: "I miratuar",
  "Pending approval": "Në pritje të miratimit",
  "Import CSV": "Importo CSV",
  Back: "Kthehu",
  "Full legal name": "Emri i plotë ligjor",
  "Student ID": "Numri i studentit",
  "Student email": "Emaili i studentit",
  "Degree or award": "Diploma ose çmimi",
  "Field of study": "Fusha e studimit",
  Honours: "Nderime",
  "Graduation date": "Data e diplomimit",
  "Issue date": "Data e lëshimit",
  Cancel: "Anulo",
  "Registering credential…": "Duke regjistruar kredencialin…",
  "Issue an academic credential": "Lësho një kredencial akademik",
  "Sharing & downloads": "Ndarja dhe shkarkimet",
  "Create verification link": "Krijo lidhje verifikimi",
  "Download PDF": "Shkarko PDF",
  "Copy link": "Kopjo lidhjen",
  Copied: "U kopjua",
  "Open verifier": "Hap verifikuesin",
  "Disable link": "Çaktivizo lidhjen",
  Disabled: "E çaktivizuar",
  Expires: "Skadon",
  days: "ditë",
  "Revoke credential": "Revoko kredencialin",
  "Reason for revocation": "Arsyeja e revokimit",
  "Registry evidence": "Dëshmia e regjistrit",
  "TAR identifier": "Identifikuesi TAR",
  Version: "Versioni",
  "Back to credentials": "Kthehu te kredencialet",
  "Independent credential verification": "Verifikim i pavarur i kredencialit",
  "Verify a qualification.": "Verifiko një kualifikim.",
  "Paste the verification link shared by the graduate.":
    "Vendos lidhjen e verifikimit të ndarë nga i diplomuari.",
  "Verification link": "Lidhja e verifikimit",
  Verify: "Verifiko",
  "Checking the Registry…": "Duke kontrolluar regjistrin…",
  "This credential is valid.": "Ky kredencial është i vlefshëm.",
  "This credential has been revoked by its issuer.":
    "Ky kredencial është revokuar nga lëshuesi.",
  "The credential does not match its blockchain proof.":
    "Kredenciali nuk përputhet me dëshminë në blockchain.",
  "This link is unavailable, disabled or expired.":
    "Kjo lidhje mungon, është çaktivizuar ose ka skaduar.",
  "Try again when the verification service is available.":
    "Provo përsëri kur shërbimi i verifikimit është i disponueshëm.",
  "Awarded to": "I është dhënë",
  "Issued by": "Lëshuar nga",
  "On-chain checksum": "Kontrolli në blockchain",
  "Recomputed checksum": "Kontrolli i rillogaritur",
  "Only information shared by the graduate is displayed.":
    "Shfaqet vetëm informacioni i ndarë nga i diplomuari.",
  "Preview CSV": "Parashiko CSV",
  "Download template": "Shkarko modelin",
  "Issue batch": "Lësho grupin",
  "Review all rows before issuing. Maximum 25 credentials per batch.":
    "Kontrollo çdo rresht para lëshimit. Maksimumi 25 kredenciale për grup.",
  "Student access": "Qasja e studentit",
  "Share links expire and can be disabled at any time.":
    "Lidhjet skadojnë dhe mund të çaktivizohen në çdo kohë.",
  "Your institution": "Institucioni juaj",
  View: "Shiko",
  Active: "Aktiv",
  "Invalid credentials": "Kredenciale të pasakta",
  English: "Anglisht",
  Albanian: "Shqip",
  "Credential language": "Gjuha e kredencialit",
};
export function t(text: string) {
  return language.value === "sq" ? sq[text] || text : text;
}
