import { useState } from "react";
import Layout from "./components/Layout";
import LoginScreen from "./components/LoginScreen";
import { PROFILE_KEY, SESSION_GRAPH_KEY, SESSION_KEY } from "./constants";
import { CURRENT_KEY, HISTORY_KEY } from "./history";
import { readStorage, writeStorage } from "./session";

function removeKey(storageName, key) {
  try { window[storageName].removeItem(key); } catch { /* Storage may be disabled. */ }
}

function readProfile() {
  // Delete credentials and old, incompatible query-based sessions left by earlier versions.
  for (const key of ["quranrag-neo4j-config", "quranrag-session", "quranrag-session-graph"]) removeKey("sessionStorage", key);
  for (const storageName of ["localStorage", "sessionStorage"]) {
    const value = readStorage(PROFILE_KEY, null, storageName);
    if (value && typeof value.name === "string" && value.name.trim() && ["guest", "local"].includes(value.mode)) {
      return { name: value.name.trim().slice(0, 60), mode: value.mode };
    }
  }
  return null;
}

export default function App() {
  const [profile, setProfile] = useState(readProfile);
  const [firstQuestion, setFirstQuestion] = useState("");
  const login = (next) => {
    const saved = { name: next.name, mode: next.mode };
    removeKey("localStorage", PROFILE_KEY); removeKey("sessionStorage", PROFILE_KEY);
    writeStorage(PROFILE_KEY, saved, next.remember ? "localStorage" : "sessionStorage");
    setFirstQuestion(next.question || "");
    setProfile(saved);
  };
  const logout = () => {
    for (const key of [PROFILE_KEY, HISTORY_KEY]) removeKey("localStorage", key);
    for (const key of [PROFILE_KEY, SESSION_KEY, SESSION_GRAPH_KEY, HISTORY_KEY, CURRENT_KEY]) removeKey("sessionStorage", key);
    setFirstQuestion("");
    setProfile(null);
  };
  return profile ? <Layout firstQuestion={firstQuestion} profile={profile} onLogout={logout} /> : <LoginScreen onLogin={login} />;
}
