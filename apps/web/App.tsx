import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { SiteHeader } from "./components/layout/SiteHeader";
import { OnboardingScreen } from "./components/onboarding/OnboardingScreen";
import { GeneratorScreen } from "./components/screens/GeneratorScreen";
import { HomeScreen } from "./components/screens/HomeScreen";
import { ArchiveScreen } from "./components/screens/ArchiveScreen";
import { SetScreen } from "./components/screens/SetScreen";
import { ArchiveProvider } from "./context/ArchiveProvider";
import { SessionProvider } from "./context/SessionProvider";
import { useSession } from "./hooks/useSession";
import { useTheme } from "./hooks/useTheme";

function AppShell() {
  const { theme, toggleTheme } = useTheme();
  const { session, signIn, signOut } = useSession();
  const user = session?.user ?? null;
  const reduceMotion = useReducedMotion();
  const location = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const routeKey = user ? location.pathname : "onboarding";

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <SiteHeader
        theme={theme}
        onToggleTheme={toggleTheme}
        showMenu={user !== null}
      />
      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          key={routeKey}
          initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          {user ? (
            // key={email}: a different account always starts from a fresh archive.
            <ArchiveProvider key={user.email}>
              <Routes location={location}>
                <Route
                  path="/"
                  element={
                    <HomeScreen user={user} onSwitchProfile={signOut} />
                  }
                />
                <Route path="/generate" element={<GeneratorScreen />} />
                <Route path="/archive" element={<ArchiveScreen />} />
                <Route path="/archive/:setId" element={<SetScreen />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </ArchiveProvider>
          ) : (
            <OnboardingScreen onComplete={signIn} />
          )}
        </motion.main>
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <SessionProvider>
        <AppShell />
      </SessionProvider>
    </BrowserRouter>
  );
}
