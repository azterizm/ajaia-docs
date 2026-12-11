import { ArrowRight, FileText, Moon, Sun } from "lucide-react";
import { type FormEvent, useState } from "react";
import { ApiError } from "../api/client";
import type { User } from "../api/types";
import { Avatar } from "./Avatar";

export function LoginView({
  users,
  onLogin,
  onSwitch,
  theme,
  onToggleTheme,
}: {
  users: User[];
  onLogin: (email: string, password: string) => Promise<void>;
  onSwitch: (id: string) => Promise<void>;
  theme: "light" | "dark";
  onToggleTheme: () => void;
}) {
  const [email, setEmail] = useState("maya@ajaia.demo");
  const [password, setPassword] = useState("demo1234");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function run(action: () => Promise<void>) {
    setPending(true);
    setError("");
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not sign in. Try again.");
    } finally {
      setPending(false);
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void run(() => onLogin(email, password));
  }

  return (
    <main className="login-page">
      <button
        type="button"
        className="icon-button theme-button login-theme"
        aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
        onClick={onToggleTheme}
      >
        {theme === "light" ? <Moon size={19} /> : <Sun size={19} />}
      </button>
      <section className="login-intro">
        <div className="brand brand-large">
          <span className="brand-mark">
            <FileText size={25} />
          </span>
          <span>Ajaia Docs</span>
        </div>
        <p className="eyebrow">A calmer place to think together</p>
        <h1>
          Good ideas start
          <br />
          with a clear page.
        </h1>
        <p className="login-lede">
          Write, organize, and share your team's best work — without the clutter.
        </p>
        <div className="login-proof">
          <span className="proof-stack">
            <Avatar user={users[0] ?? { name: "M C", avatarColor: "#6d5ce7" }} />
            <Avatar user={users[1] ?? { name: "A R", avatarColor: "#0f9f8f" }} />
            <Avatar user={users[2] ?? { name: "S P", avatarColor: "#e27b42" }} />
          </span>
          <span>One workspace. Every voice.</span>
        </div>
      </section>
      <section className="login-card" aria-labelledby="sign-in-title">
        <p className="eyebrow">Welcome back</p>
        <h2 id="sign-in-title">Step into your workspace</h2>
        <p className="muted">Choose a demo teammate for one-click access.</p>
        <div className="demo-users">
          {users.map((user) => (
            <button
              type="button"
              className="demo-user"
              key={user.id}
              disabled={pending}
              onClick={() => void run(() => onSwitch(user.id))}
            >
              <Avatar user={user} />
              <span>
                <strong>{user.name}</strong>
                <small>{user.roleTitle}</small>
              </span>
              <ArrowRight size={17} />
            </button>
          ))}
        </div>
        <div className="divider">
          <span>or use email</span>
        </div>
        <form onSubmit={submit} className="login-form">
          <label htmlFor="email">Email address</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <div className="label-row">
            <label htmlFor="password">Password</label>
            <span>Demo: demo1234</span>
          </div>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="button button-primary button-full" disabled={pending}>
            {pending ? "Signing in…" : "Sign in to Ajaia"}
            <ArrowRight size={17} />
          </button>
        </form>
      </section>
      <footer className="login-footer">Thoughtful by design. Private by default.</footer>
    </main>
  );
}
