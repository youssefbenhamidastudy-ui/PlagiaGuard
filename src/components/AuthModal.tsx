import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { X, Mail, Lock, User, LogIn, UserPlus, KeyRound } from "lucide-react";

type Mode = "login" | "register" | "forgot";

interface AuthModalProps {
  onClose: () => void;
}

export default function AuthModal({ onClose }: AuthModalProps) {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.message);
      else onClose();
    } else if (mode === "register") {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: name } },
      });
      if (error) setError(error.message);
      else setSuccess("Compte créé ! Vérifiez votre email pour confirmer.");
    } else if (mode === "forgot") {
      if (!email.trim()) {
        setError("Veuillez entrer votre adresse email.");
        setLoading(false);
        return;
      }
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      });
      if (error) setError(error.message);
      else setSuccess("Un email de réinitialisation a été envoyé ! Vérifiez votre boîte de réception.");
    }
    setLoading(false);
  };

  const switchMode = (newMode: Mode) => {
    setMode(newMode);
    setError(null);
    setSuccess(null);
  };

  const getIcon = () => {
    switch (mode) {
      case "login": return <LogIn className="w-6 h-6 text-primary" />;
      case "register": return <UserPlus className="w-6 h-6 text-primary" />;
      case "forgot": return <KeyRound className="w-6 h-6 text-primary" />;
    }
  };

  const getTitle = () => {
    switch (mode) {
      case "login": return "Connexion";
      case "register": return "Créer un compte";
      case "forgot": return "Mot de passe oublié";
    }
  };

  const getSubtitle = () => {
    switch (mode) {
      case "login": return "Accédez à votre historique d'analyses";
      case "register": return "Rejoignez PlagiaGuard gratuitement";
      case "forgot": return "Recevez un lien de réinitialisation par email";
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)" }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-card border border-border/60 rounded-2xl shadow-2xl w-full max-w-md p-8 relative animate-in fade-in zoom-in-95 duration-200">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Logo / titre */}
        <div className="text-center mb-8">
          <div className="inline-flex p-3 rounded-2xl bg-primary/10 mb-3">
            {getIcon()}
          </div>
          <h2 className="text-2xl font-bold text-foreground">{getTitle()}</h2>
          <p className="text-sm text-muted-foreground mt-1">{getSubtitle()}</p>
        </div>

        <div className="space-y-4">
          {mode === "register" && (
            <div className="space-y-1.5">
              <Label htmlFor="name">Nom d'affichage</Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="name"
                  placeholder="Votre nom"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                placeholder="vous@exemple.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-10"
                onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
              />
            </div>
          </div>

          {mode !== "forgot" && (
            <div className="space-y-1.5">
              <Label htmlFor="password">Mot de passe</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10"
                  onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
                />
              </div>
            </div>
          )}

          {error && (
            <p className="text-sm text-danger bg-danger/10 border border-danger/20 rounded-lg px-3 py-2">{error}</p>
          )}
          {success && (
            <p className="text-sm text-success bg-success/10 border border-success/20 rounded-lg px-3 py-2">{success}</p>
          )}

          <Button onClick={handleSubmit} disabled={loading} className="w-full gradient-btn" size="lg">
            {loading
              ? "Chargement…"
              : mode === "login"
              ? "Se connecter"
              : mode === "register"
              ? "Créer mon compte"
              : "Envoyer le lien"}
          </Button>
        </div>

        <div className="mt-6 text-center text-sm text-muted-foreground space-y-2">
          {mode === "login" && (
            <>
              <div>
                <button onClick={() => switchMode("forgot")} className="text-primary hover:underline font-medium text-xs">
                  Mot de passe oublié ?
                </button>
              </div>
              <div>
                Pas encore de compte ?{" "}
                <button onClick={() => switchMode("register")} className="text-primary hover:underline font-medium">
                  S'inscrire
                </button>
              </div>
            </>
          )}
          {mode === "register" && (
            <div>
              Déjà un compte ?{" "}
              <button onClick={() => switchMode("login")} className="text-primary hover:underline font-medium">
                Se connecter
              </button>
            </div>
          )}
          {mode === "forgot" && (
            <div>
              <button onClick={() => switchMode("login")} className="text-primary hover:underline font-medium">
                ← Retour à la connexion
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
