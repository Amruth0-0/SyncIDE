import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App/App";
import ErrorBoundary from "./components/ErrorBoundary";
import { AppProvider } from "./context/AppContext.jsx";


createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary>
      <AppProvider>
        <App />
      </AppProvider>
    </ErrorBoundary>
  </StrictMode>,
);

