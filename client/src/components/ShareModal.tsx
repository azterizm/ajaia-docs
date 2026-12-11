import { Check, Copy, Link2, UserPlus, Users } from "lucide-react";
import { type FormEvent, useState } from "react";
import { ApiError, api } from "../api/client";
import type { DocumentDetail, Permission, Share, User } from "../api/types";
import { Avatar } from "./Avatar";
import { Modal } from "./Modal";

export function ShareModal({
  open,
  document,
  users,
  onClose,
  onSharesChange,
  onToast,
}: {
  open: boolean;
  document: DocumentDetail;
  users: User[];
  onClose: () => void;
  onSharesChange: (shares: Share[]) => void;
  onToast: (message: string) => void;
}) {
  const [email, setEmail] = useState("");
  const [permission, setPermission] = useState<Permission>("viewer");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);
  const teammates = users.filter(
    (user) =>
      user.id !== document.owner.id && !document.shares.some((share) => share.userId === user.id),
  );

  async function action(work: () => Promise<Share[]>) {
    setPending(true);
    setError("");
    try {
      onSharesChange(await work());
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not update sharing.");
    } finally {
      setPending(false);
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void action(() => api.shares.create(document.id, email, permission));
    setEmail("");
  }
  async function copyLink() {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    onToast("Document link copied");
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <Modal open={open} onClose={onClose} titleId="share-title" className="share-modal">
      <span className="modal-symbol">
        <Users size={23} />
      </span>
      <h1 id="share-title">Share “{document.title}”</h1>
      <p className="modal-description">Invite a teammate and choose exactly what they can do.</p>
      <form className="share-form" onSubmit={submit}>
        <div className="share-quick-picks">
          {teammates.map((user) => (
            <button
              type="button"
              key={user.id}
              className={email === user.email ? "selected" : ""}
              onClick={() => setEmail(user.email)}
            >
              <Avatar user={user} size="sm" />
              <span>{user.name.split(" ")[0]}</span>
            </button>
          ))}
        </div>
        <label htmlFor="share-email">Teammate email</label>
        <div className="share-input-row">
          <input
            id="share-email"
            type="email"
            autoComplete="email"
            placeholder="name@ajaia.demo"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <label className="visually-hidden" htmlFor="share-permission">
            Permission
          </label>
          <select
            id="share-permission"
            value={permission}
            onChange={(event) => setPermission(event.target.value as Permission)}
          >
            <option value="editor">Can edit</option>
            <option value="viewer">Can view</option>
          </select>
          <button type="submit" className="button button-primary" disabled={pending || !email}>
            <UserPlus size={16} />
            Share
          </button>
        </div>
      </form>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <section className="collaborators">
        <h2>
          People with access <span>{document.shares.length}</span>
        </h2>
        <div className="collaborator">
          <Avatar user={document.owner} />
          <span>
            <strong>{document.owner.name}</strong>
            <small>{document.owner.email}</small>
          </span>
          <span className="owner-label">Owner</span>
        </div>
        {document.shares.map((share) => (
          <div className="collaborator" key={share.userId}>
            <Avatar user={share} />
            <span>
              <strong>{share.name}</strong>
              <small>{share.email}</small>
            </span>
            <label className="visually-hidden" htmlFor={"permission-" + share.userId}>
              Permission for {share.name}
            </label>
            <select
              id={"permission-" + share.userId}
              className="compact-select"
              disabled={pending}
              value={share.permission}
              onChange={(event) =>
                void action(() =>
                  api.shares.update(document.id, share.userId, event.target.value as Permission),
                )
              }
            >
              <option value="editor">Can edit</option>
              <option value="viewer">Can view</option>
            </select>
            <button
              type="button"
              className="text-button danger-text"
              disabled={pending}
              onClick={() =>
                void action(async () => {
                  await api.shares.remove(document.id, share.userId);
                  return api.shares.list(document.id);
                })
              }
            >
              Remove
            </button>
          </div>
        ))}
        {document.shares.length === 0 && (
          <p className="empty-collaborators">No collaborators yet. Choose a teammate above.</p>
        )}
      </section>
      <div className="share-link-row">
        <span>
          <Link2 size={17} />
          <span>
            <strong>Document link</strong>
            <small>Only people with access can open it</small>
          </span>
        </span>
        <button type="button" className="button button-secondary" onClick={() => void copyLink()}>
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
    </Modal>
  );
}
