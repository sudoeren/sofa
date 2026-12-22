import { Route, Routes } from "react-router-dom";
import { useLanguage } from "./lib/i18n";
import { Landing } from "./routes/Landing";
import { NotFound } from "./routes/NotFound";
import { SpaceRoute } from "./routes/SpaceRoute";

export function App() {
  // everything below is written in this language; a new one renders it all again
  useLanguage();
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/s/:spaceId" element={<SpaceRoute />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
