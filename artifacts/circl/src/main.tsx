import { createRoot } from "react-dom/client";

import { lazy, Suspense } from "react";
const App = location.pathname.startsWith("/studio/")
  ? lazy(() => import("./studio"))
  : lazy(() => import("./App"));

import "./index.css";

createRoot(document.getElementById("root")!).render(
  <Suspense>
    <App />
  </Suspense>,
);
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/space-grotesk";
import "./experience.css";
import "./worlds.css";
