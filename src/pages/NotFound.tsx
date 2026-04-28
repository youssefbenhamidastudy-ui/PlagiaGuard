import { useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import AnimatedBackground from "@/components/AnimatedBackground";

const NotFound = () => {
  const location = useLocation();
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains("dark"));

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center relative">
      <AnimatedBackground isDark={isDark} />
      <div className="text-center relative z-10">
        <h1 className="mb-4 text-8xl font-black hero-title">404</h1>
        <p className="mb-2 text-xl font-semibold text-foreground">Page introuvable</p>
        <p className="mb-6 text-sm text-muted-foreground max-w-sm mx-auto">
          La page <code className="text-xs bg-muted px-1.5 py-0.5 rounded">{location.pathname}</code> n'existe pas.
        </p>
        <a
          href="/"
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-medium text-sm gradient-btn text-white"
        >
          ← Retour à l'accueil
        </a>
      </div>
    </div>
  );
};

export default NotFound;
