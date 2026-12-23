"use client";

import {
  BookOpen,
  Check,
  Image as ImageIcon,
  Inbox,
  LockKeyhole,
  Pencil,
  Save,
  ShieldCheck,
  UserCheck,
  UserMinus,
  UserPlus,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AdminProfileAvatar } from "@/components/admin-profile-avatar";

type Permission = "content" | "media" | "submissions";
type Profile = {
  displayName: string;
  title: string;
  bio: string;
  avatarUrl: string;
};
type EditorAccount = {
  id: string;
  email: string;
  status: "active" | "disabled";
  createdAt: string;
  profile: Profile;
  permissions: Permission[];
};
type OwnerAccount = { email: string; profile: Profile };
type EditorResponse = {
  owner?: OwnerAccount;
  editors?: EditorAccount[];
  editor?: EditorAccount;
  profile?: Profile;
  error?: string;
};

const emptyProfile: Profile = { displayName: "", title: "", bio: "", avatarUrl: "" };
const permissionOptions: Array<{
  id: Permission;
  label: string;
  description: string;
  icon: typeof BookOpen;
}> = [
  { id: "content", label: "Content", description: "Create, update, publish, and remove catalog content.", icon: BookOpen },
  { id: "media", label: "Media", description: "Upload, organize, and manage images and documents.", icon: ImageIcon },
  { id: "submissions", label: "Submissions", description: "Read and review community contributions.", icon: Inbox },
];

function displayName(profile: Profile, email: string) {
  return profile.displayName.trim() || email.split("@")[0];
}

function formatCreatedAt(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : `Added ${date.toLocaleDateString()}`;
}

function ProfileFields({
  profile,
  id,
  onChange,
}: {
  profile: Profile;
  id: string;
  onChange: <K extends keyof Profile>(field: K, value: Profile[K]) => void;
}) {
  const previewName = profile.displayName.trim() || "Team member";
  return (
    <div className="admin-profile-edit-layout">
      <div className="admin-profile-preview">
        <AdminProfileAvatar name={previewName} avatarUrl={profile.avatarUrl} size={68} />
        <span>Profile photo preview</span>
      </div>
      <div className="admin-profile-fields">
        <label>
          Display name
          <input value={profile.displayName} maxLength={80} onChange={(event) => onChange("displayName", event.target.value)} placeholder="Full name" />
        </label>
        <label>
          Role or title
          <input value={profile.title} maxLength={100} onChange={(event) => onChange("title", event.target.value)} placeholder="e.g. Academic editor" />
        </label>
        <label className="admin-profile-photo-field">
          Profile picture URL
          <input
            type="url"
            value={profile.avatarUrl}
            maxLength={2048}
            onChange={(event) => onChange("avatarUrl", event.target.value)}
            placeholder="https://..."
            aria-describedby={`${id}-photo-help`}
          />
          <small id={`${id}-photo-help`}>Use a secure https image URL. Google profile photos are filled in automatically when available.</small>
        </label>
        <label className="admin-profile-bio-field">
          About
          <textarea value={profile.bio} maxLength={500} rows={3} onChange={(event) => onChange("bio", event.target.value)} placeholder="A short introduction" />
        </label>
      </div>
    </div>
  );
}

export function AdminEditorManager({ onOwnerProfileChange }: { onOwnerProfileChange: (profile: Profile) => void }) {
  const [editors, setEditors] = useState<EditorAccount[]>([]);
  const [owner, setOwner] = useState<OwnerAccount | null>(null);
  const [ownerDraft, setOwnerDraft] = useState<Profile>(emptyProfile);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadEditors = useCallback(async () => {
    const response = await fetch("/api/admin/editors", { cache: "no-store" });
    const payload = await response.json() as EditorResponse;
    if (!response.ok) throw new Error(payload.error ?? "Team profiles could not be loaded.");
    setEditors(payload.editors ?? []);
    if (payload.owner) {
      setOwner(payload.owner);
      setOwnerDraft(payload.owner.profile);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        await loadEditors();
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Team profiles could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [loadEditors]);

  function updateEditorDraft<K extends keyof Profile>(id: string, field: K, value: Profile[K]) {
    setEditors((current) => current.map((editor) => editor.id === id
      ? { ...editor, profile: { ...editor.profile, [field]: value } }
      : editor));
  }

  function togglePermission(id: string, permission: Permission) {
    setEditors((current) => current.map((editor) => editor.id === id
      ? {
          ...editor,
          permissions: editor.permissions.includes(permission)
            ? editor.permissions.filter((item) => item !== permission)
            : [...editor.permissions, permission],
        }
      : editor));
  }

  async function addEditor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusyId("new");
    try {
      const response = await fetch("/api/admin/editors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const payload = await response.json() as EditorResponse;
      if (!response.ok || !payload.editor) throw new Error(payload.error ?? "Editor access could not be granted.");
      setEmail("");
      await loadEditors();
      setMessage(`${payload.editor.email} can now sign in with Google. Adjust their permissions from the profile card.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Editor access could not be granted.");
    } finally {
      setBusyId("");
    }
  }

  async function saveOwnerProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyId("owner-profile");
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ownerDraft),
      });
      const payload = await response.json() as EditorResponse;
      if (!response.ok || !payload.profile) throw new Error(payload.error ?? "Owner profile could not be saved.");
      setOwner((current) => current ? { ...current, profile: payload.profile! } : current);
      setOwnerDraft(payload.profile);
      onOwnerProfileChange(payload.profile);
      setMessage("Owner profile updated.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Owner profile could not be saved.");
    } finally {
      setBusyId("");
    }
  }

  async function saveEditor(event: FormEvent<HTMLFormElement>, editor: EditorAccount) {
    event.preventDefault();
    setBusyId(editor.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/editors/${encodeURIComponent(editor.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: editor.profile, permissions: editor.permissions }),
      });
      const payload = await response.json() as EditorResponse;
      if (!response.ok) throw new Error(payload.error ?? "Editor profile and permissions could not be saved.");
      await loadEditors();
      setMessage(`Profile and access updated for ${editor.email}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Editor profile and permissions could not be saved.");
    } finally {
      setBusyId("");
    }
  }

  async function updateEditorAccess(editor: EditorAccount) {
    setBusyId(editor.id);
    setError("");
    setMessage("");
    try {
      if (editor.status === "active") {
        if (!window.confirm(`Remove editor access for ${editor.email}? Their current admin session will stop working.`)) return;
        const response = await fetch(`/api/admin/editors/${encodeURIComponent(editor.id)}`, { method: "DELETE" });
        const payload = await response.json() as { error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Editor access could not be removed.");
      } else {
        const response = await fetch("/api/admin/editors", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: editor.email }),
        });
        const payload = await response.json() as EditorResponse;
        if (!response.ok) throw new Error(payload.error ?? "Editor access could not be restored.");
      }
      await loadEditors();
      setMessage(editor.status === "active"
        ? `Editor access was removed for ${editor.email}.`
        : `Editor access was restored for ${editor.email}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Editor access could not be updated.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="admin-team-access">
      <section className="admin-team-section admin-owner-profile" aria-labelledby="admin-owner-heading">
        <div className="admin-team-section-heading">
          <div>
            <span className="eyebrow">Workspace administrator</span>
            <h2 id="admin-owner-heading">Owner profile</h2>
            <p>The owner has full access to content, media, submissions, team permissions, and Drive storage.</p>
          </div>
          {owner && <span className="admin-team-count"><ShieldCheck size={14} /> Owner</span>}
        </div>
        {owner ? (
          <>
            <div className="admin-team-person">
              <AdminProfileAvatar name={displayName(owner.profile, owner.email)} avatarUrl={owner.profile.avatarUrl} size={56} />
              <div className="admin-team-person-copy">
                <strong>{displayName(owner.profile, owner.email)}</strong>
                <span>{owner.email}</span>
                {owner.profile.title && <small>{owner.profile.title}</small>}
              </div>
              <span className="admin-owner-access"><LockKeyhole size={13} /> Full access</span>
            </div>
            <details className="admin-profile-details">
              <summary><Pencil size={14} /> Edit owner profile</summary>
              <form className="admin-profile-edit-form" onSubmit={(event) => void saveOwnerProfile(event)}>
                <ProfileFields
                  id="owner"
                  profile={ownerDraft}
                  onChange={(field, value) => setOwnerDraft((current) => ({ ...current, [field]: value }))}
                />
                <button className="primary-button" type="submit" disabled={busyId === "owner-profile"}>
                  <Save size={15} /> {busyId === "owner-profile" ? "Saving…" : "Save owner profile"}
                </button>
              </form>
            </details>
          </>
        ) : loading ? (
          <p className="drive-manager-empty" role="status">Loading owner profile…</p>
        ) : (
          <p className="form-error" role="alert">Owner profile is unavailable.</p>
        )}
      </section>

      <section className="admin-editor-manager" aria-labelledby="admin-editor-heading">
        <div className="admin-editor-heading">
          <div>
            <span className="eyebrow">Access management</span>
            <h2 id="admin-editor-heading">Editor profiles</h2>
            <p>Set an editor’s profile and grant only the workspace permissions they need.</p>
          </div>
          <span className="admin-team-count">{editors.length} {editors.length === 1 ? "editor" : "editors"}</span>
        </div>

        <form className="admin-editor-form" onSubmit={addEditor}>
          <label htmlFor="admin-editor-email">Invite with Google account</label>
          <div>
            <input
              id="admin-editor-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="editor@example.com"
              maxLength={254}
              required
            />
            <button className="primary-button" type="submit" disabled={busyId === "new"}>
              <UserPlus size={15} /> Add editor
            </button>
          </div>
          <small>New editors receive content, media, and submission access by default. You can adjust permissions below.</small>
        </form>

        {error && <p className="form-error" role="alert">{error}</p>}
        {message && <p className="form-success" role="status">{message}</p>}

        {loading ? (
          <p className="drive-manager-empty" role="status">Loading editor profiles…</p>
        ) : editors.length ? (
          <div className="admin-team-grid" aria-label="Editor profiles">
            {editors.map((editor) => {
              const name = displayName(editor.profile, editor.email);
              return (
                <article className={`admin-team-card${editor.status === "disabled" ? " is-disabled" : ""}`} key={editor.id}>
                  <div className="admin-team-person">
                    <AdminProfileAvatar name={name} avatarUrl={editor.profile.avatarUrl} size={52} />
                    <div className="admin-team-person-copy">
                      <strong>{name}</strong>
                      <span>{editor.email}</span>
                      {editor.profile.title && <small>{editor.profile.title}</small>}
                    </div>
                    <span className={`admin-editor-status ${editor.status}`}>
                      {editor.status === "active" ? "Active" : "Disabled"}
                    </span>
                  </div>
                  {editor.profile.bio && <p className="admin-team-bio">{editor.profile.bio}</p>}
                  <div className="admin-team-permission-tags">
                    {permissionOptions.filter(({ id }) => editor.permissions.includes(id)).map(({ id, label, icon: Icon }) => (
                      <span key={id}><Icon size={12} /> {label}</span>
                    ))}
                    {!editor.permissions.length && <span className="no-permissions">No workspace permissions</span>}
                  </div>
                  <small className="admin-team-created">{formatCreatedAt(editor.createdAt)}</small>
                  <details className="admin-profile-details">
                    <summary><Pencil size={14} /> Edit profile &amp; permissions</summary>
                    <form className="admin-profile-edit-form" onSubmit={(event) => void saveEditor(event, editor)}>
                      <ProfileFields
                        id={editor.id}
                        profile={editor.profile}
                        onChange={(field, value) => updateEditorDraft(editor.id, field, value)}
                      />
                      <fieldset className="admin-permission-fieldset">
                        <legend>Workspace permissions</legend>
                        {permissionOptions.map(({ id, label, description, icon: Icon }) => (
                          <label className={`admin-permission-option${editor.permissions.includes(id) ? " is-enabled" : ""}`} key={id}>
                            <input
                              type="checkbox"
                              checked={editor.permissions.includes(id)}
                              onChange={() => togglePermission(editor.id, id)}
                            />
                            <span className="admin-permission-option-icon"><Icon size={16} /></span>
                            <span><strong>{label}</strong><small>{description}</small></span>
                            {editor.permissions.includes(id) && <Check className="admin-permission-check" size={15} />}
                          </label>
                        ))}
                      </fieldset>
                      <div className="admin-profile-actions">
                        <button className="primary-button" type="submit" disabled={busyId === editor.id}>
                          <Save size={15} /> {busyId === editor.id ? "Saving…" : "Save changes"}
                        </button>
                        <button
                          className={editor.status === "active" ? "danger-button" : "secondary-button"}
                          type="button"
                          disabled={!!busyId}
                          onClick={() => void updateEditorAccess(editor)}
                        >
                          {editor.status === "active"
                            ? <><UserMinus size={14} /> Disable access</>
                            : <><UserCheck size={14} /> Restore access</>}
                        </button>
                      </div>
                    </form>
                  </details>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="drive-manager-empty"><strong>No editor profiles yet</strong><span>Add an editor’s Google email to grant access to content and media tools.</span></div>
        )}
      </section>
    </div>
  );
}
