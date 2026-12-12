import React from "react";
import ReactDOM from "react-dom/client";
import "./App.css";
import App from "./App";
import { ErrorBoundary } from "./shared/ui/ErrorBoundary";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
