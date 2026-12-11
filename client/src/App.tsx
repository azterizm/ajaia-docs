import { FileText, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "./api/client";
import type { User } from "./api/types";
import { LoginView } from "./components/LoginView";
import { Workspace } from "./components/Workspace";
import { useTheme } from "./hooks/useTheme";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [startupError, setStartupError] = useState("");
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    Promise.all([api.auth.users(), api.auth.me().catch(() => null)])
      .then(([teammates, current]) => {
        setUsers(teammates);
        setUser(current);
      })
      .catch(() =>
        setStartupError(
          "The workspace could not load. Check that the API server is running and refresh.",
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string) {
    setUser(await api.auth.login(email, password));
    window.history.replaceState({}, "", "/");
  }
  async function switchAccount(userId: string) {
    setUser(await api.auth.switch(userId));
    window.history.replaceState({}, "", "/");
  }
  async function logout() {
    await api.auth.logout();
    setUser(null);
    window.history.replaceState({}, "", "/");
  }

  if (loading)
    return (
      <main className="startup-screen">
        <span className="brand-mark">
          <FileText size={25} />
        </span>
        <LoaderCircle className="spin" size={22} />
        <p>Preparing your workspace…</p>
      </main>
    );
  if (startupError)
    return (
      <main className="startup-screen">
        <span className="brand-mark">
          <FileText size={25} />
        </span>
        <h1>Ajaia Docs</h1>
        <p role="alert">{startupError}</p>
        <button
          type="button"
          className="button button-primary"
          onClick={() => window.location.reload()}
        >
          Try again
        </button>
      </main>
    );
  if (!user)
    return (
      <LoginView
        users={users}
        onLogin={login}
        onSwitch={switchAccount}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  return (
    <Workspace
      key={user.id}
      user={user}
      users={users}
      onSwitch={switchAccount}
      onLogout={logout}
      theme={theme}
      onToggleTheme={toggleTheme}
    />
  );
}
