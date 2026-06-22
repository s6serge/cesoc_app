import { useState } from "react";
import cesocLogo from "../assets/cesoc_logo.svg";
import { useAuth } from "./AuthContext";

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-shell">
      <form className="login-card" onSubmit={handleSubmit}>
        <div className="login-brand">
          <div className="brand-logo-shell">
            <img src={cesocLogo} alt="CESOC" className="brand-logo" />
          </div>
          <p className="eyebrow">Administration</p>
          <h1>Console admin</h1>
          <p className="section-copy">Connecte-toi pour acceder au tableau de bord.</p>
        </div>

        {error ? <div className="banner error-banner">{error}</div> : null}

        <label className="login-field">
          Email
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="admin@cesoc.local"
            autoComplete="username"
            required
          />
        </label>

        <label className="login-field">
          Mot de passe
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Mot de passe"
            autoComplete="current-password"
            required
          />
        </label>

        <button className="primary-button login-submit" type="submit" disabled={submitting}>
          {submitting ? "Connexion..." : "Se connecter"}
        </button>
      </form>
    </div>
  );
}
