import React, { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AuthProvider } from "./auth/AuthProvider";
import { RequireAuth } from "./auth/RequireAuth";
import { RetainTestingPage } from "./components/RetainTestingPage";
import "./styles.css";
import "./retainTesting.css";
createRoot(document.getElementById("root")!).render(
  <StrictMode><AuthProvider><RequireAuth required toolName="Retain Testing"><RetainTestingPage /></RequireAuth></AuthProvider></StrictMode>,
);
