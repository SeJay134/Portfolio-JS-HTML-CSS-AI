import React, { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AuthProvider } from "./auth/AuthProvider";
import { AuctionsPage } from "./components/AuctionsPage";
import "./styles.css";
import "./blog.css";
import "./auctions.css";

createRoot(document.getElementById("root")!).render(<StrictMode><AuthProvider><AuctionsPage /></AuthProvider></StrictMode>);
