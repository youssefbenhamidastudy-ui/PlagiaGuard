import { useState, useEffect } from "react";
import PlagiarismChecker from "@/components/PlagiarismChecker";
import TextComparer from "@/components/TextComparer";
import AnalysisHistory from "@/components/AnalysisHistory";
import StatsCard from "@/components/StatsCard";
import AuthModal from "@/components/AuthModal";

import AnimatedBackground from "@/components/AnimatedBackground";
import { useAuth } from "@/hooks/useAuth";
import { ShieldCheck, LogIn, LogOut, User, Sun, Moon, Search, GitCompareArrows } from "lucide-react";
import { Button } from "@/components/ui/button";

// Logo SVG inline
const PlagiaGuardLogo = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="plagiagrad" x1="0" y1="0" x2="24" y2="24">
        <stop offset="0%" stopColor="#00FFC6" />
        <stop offset="100%" stopColor="#00A3FF" />
      </linearGradient>
    </defs>
    <path
      d="M12 2L4 6V11C4 16 7.5 19.5 12 22C16.5 19.5 20 16 20 11V6L12 2Z"
      stroke="url(#plagiagrad)"
      strokeWidth="1.8"
      strokeLinejoin="round"
      fill="none"
    />
    <path
      d="M8.5 12.5L11 15L16 10"
      stroke="url(#plagiagrad)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

type Mode = "analyze" | "compare";

const Index = () => {
  const { user, loading, signOut } = useAuth();
  const [showAuth, setShowAuth] = useState(false);
  const [isDark, setIsDark] = useState(() => localStorage.getItem("theme") === "dark");
  const [mode, setMode] = useState<Mode>("analyze");

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  }, [isDark]);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "transparent" }}>

      <AnimatedBackground isDark={isDark} />

      {/* Navbar */}
      <nav className="navbar">
        <div className="navbar-inner">
          {/* Logo */}
          <div className="nav-logo-group">
            <PlagiaGuardLogo size={22} />
            <span style={{ color: "hsl(var(--foreground))" }}>PlagiaGuard</span>
          </div>

          {/* Actions */}
          <div className="nav-actions">
            {/* Theme toggle */}
            <button
              onClick={() => setIsDark(!isDark)}
              className="theme-toggle-wrap"
              title={isDark ? "Passer en mode clair" : "Passer en mode sombre"}
            >
              <Sun className={`theme-toggle-icon ${!isDark ? "active" : ""}`} />
              <div className="theme-toggle-pill" />
              <Moon className={`theme-toggle-icon ${isDark ? "active" : ""}`} />
            </button>

            {!loading && (
              <>
                <div className="nav-divider" />
                {user ? (
                  <div className="flex items-center gap-2.5">
                    <div className="flex items-center gap-2 text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <div className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: "hsl(var(--primary) / 0.12)", border: "1px solid hsl(var(--primary) / 0.2)" }}>
                        <User className="w-3.5 h-3.5" style={{ color: "hsl(var(--primary))" }} />
                      </div>
                      <span className="hidden sm:inline text-sm font-medium">{user.email?.split("@")[0]}</span>
                    </div>
                    <Button variant="ghost" size="sm" onClick={signOut} className="gap-1.5 text-xs h-8 px-3">
                      <LogOut className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Déconnexion</span>
                    </Button>
                  </div>
                ) : (
                  <Button size="sm" onClick={() => setShowAuth(true)} className="gap-2 h-8 px-4 gradient-btn">
                    <LogIn className="w-3.5 h-3.5" />
                    Connexion
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Header */}
      <header className="pt-14 pb-8 px-4 text-center">
        <div className="hero-badge">
          <div className="hero-icon-wrap flex items-center justify-center">
            <PlagiaGuardLogo size={64} />
          </div>
        </div>
        <h1 className="hero-title">PlagiaGuard</h1>
        <p className="hero-subtitle">
          Analysez votre texte pour détecter les risques de plagiat grâce à une analyse linguistique avancée.
        </p>
        <div className="hero-chips">
          {["Analyse rapide", "100% confidentiel", "Résultats détaillés"].map((label) => (
            <div key={label} className="hero-chip">
              <ShieldCheck className="w-3 h-3" style={{ color: "hsl(var(--primary))" }} />
              <span>{label}</span>
            </div>
          ))}
        </div>
      </header>

      {/* Mode tabs */}
      <div className="px-4 max-w-2xl mx-auto w-full mb-6 tabs-container">
        <div className="mode-tabs">
          <button
            className={`mode-tab ${mode === "analyze" ? "active" : ""}`}
            onClick={() => setMode("analyze")}
          >
            <Search className="w-3.5 h-3.5" />
            Analyser un texte
          </button>
          <button
            className={`mode-tab ${mode === "compare" ? "active" : ""}`}
            onClick={() => setMode("compare")}
          >
            <GitCompareArrows className="w-3.5 h-3.5" />
            Comparer deux textes
          </button>
        </div>
      </div>

      <main className="flex-1 px-4 pb-20 space-y-6">
        {mode === "analyze" ? (
          <>
            <PlagiarismChecker user={user} onRequestAuth={() => setShowAuth(true)} />
            <div className="max-w-2xl mx-auto space-y-6">
              <StatsCard user={user} />
              <AnalysisHistory user={user} />
            </div>
          </>
        ) : (
          <TextComparer />
        )}
      </main>

      {/* Enhanced footer */}
      <footer className="app-footer">
        <div className="footer-links">
          <span className="footer-link">Confidentialité</span>
          <div className="footer-dot" />
          <span className="footer-link">Conditions</span>
          <div className="footer-dot" />
          <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="footer-link">
            GitHub
          </a>
        </div>
        <p>PlagiaGuard — Détection de plagiat simplifiée · v1.0</p>
      </footer>

      {showAuth && <AuthModal onClose={() => setShowAuth(false)} />}
    </div>
  );
};

export default Index;
