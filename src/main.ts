import { createApp } from "vue";
import { createRouter, createWebHistory } from "vue-router";
import App from "./App.vue";
import Dashboard from "./views/Dashboard.vue";
import Issue from "./views/Issue.vue";
import Verify from "./views/Verify.vue";
import Credential from "./views/Credential.vue";
import Login from "./views/Login.vue";
import Import from "./views/Import.vue";
import Demo from "./views/Demo.vue";
import Activate from "./views/Activate.vue";
import { loadSession, session } from "./session";
import "./style.css";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", component: Dashboard },
    { path: "/demo", component: Demo },
    { path: "/login", component: Login },
    { path: "/activate", component: Activate },
    { path: "/import", component: Import },
    { path: "/issue", component: Issue },
    { path: "/verify", component: Verify },
    { path: "/verify/:id", component: Verify },
    { path: "/credentials/:id", component: Credential },
  ],
});
router.beforeEach(async (to) => {
  if (!session.loaded) await loadSession();
  if (
    to.path.startsWith("/verify") ||
    to.path === "/login" ||
    to.path === "/activate" ||
    to.path === "/demo"
  )
    return true;
  if (!session.user) return "/login";
  if (
    ["/issue", "/import"].includes(to.path) &&
    !(session.user.role === "issuer" && session.user.approved)
  )
    return "/";
});

createApp(App).use(router).mount("#app");
