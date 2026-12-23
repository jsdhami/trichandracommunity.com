"use client";

import { AlertTriangle, Check, HardDrive, Link2, RefreshCw, Save, Unplug } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type DriveAccount = {
  id: string;
  email: string;
  status: "connected" | "reconnect_required" | "disconnected";
  priority: number;
  enabled: boolean;
  rootFolderName: string;
  storageUsageBytes: number | null;
  storageDriveUsageBytes: number | null;
  storageLimitBytes: number | null;
  storageAvailableBytes: number | null;
  storageLimitUnreported: boolean;
  fileCount: number;
  managedBytes: number;
  publishedReferenceCount: number;
  lastSyncedAt: string | null;
};

type AccountSettings = { priority: number; enabled: boolean; rootFolderName: string };
type AccountResponse = {
  configured?: boolean;
  accounts?: DriveAccount[];
  summary?: { connectedAccounts: number; enabledAccounts: number; managedFiles: number; managedBytes: number };
  error?: string;
};

function formatBytes(bytes: number | null) {
  if (bytes === null) return "Not reported";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unitIndex]}`;
}

function formatDate(value: string | null) {
  if (!value) return "Not synced yet";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not synced yet" : date.toLocaleString();
}

async function responseError(response: Response, fallback: string) {
  const payload = await response.json() as { error?: string };
  return response.ok ? "" : payload.error ?? fallback;
}

export function GoogleDriveManager({ callbackStatus = "" }: { callbackStatus?: string }) {
  const [accounts, setAccounts] = useState<DriveAccount[]>([]);
  const [settings, setSettings] = useState<Record<string, AccountSettings>>({});
  const [summary, setSummary] = useState<AccountResponse["summary"]>();
  const [configured, setConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!callbackStatus) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("drive");
    window.history.replaceState({}, "", url);
  }, [callbackStatus]);

  const loadAccounts = useCallback(async () => {
    const response = await fetch("/api/admin/drive/accounts", { cache: "no-store" });
    const payload = await response.json() as AccountResponse;
    if (!response.ok) throw new Error(payload.error ?? "Could not load Google Drive accounts.");
    const rows = payload.accounts ?? [];
    setAccounts(rows);
    setSettings(Object.fromEntries(rows.map((account) => [
      account.id,
      { priority: account.priority, enabled: account.enabled, rootFolderName: account.rootFolderName },
    ])));
    setSummary(payload.summary);
    setConfigured(payload.configured === true);
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        await loadAccounts();
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load Google Drive accounts.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [loadAccounts]);

  async function connect(email?: string) {
    setError("");
    setMessage("");
    setBusyId(email ?? "new");
    try {
      const response = await fetch("/api/admin/drive/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(email ? { email } : {}),
      });
      const payload = await response.json() as { authorizationUrl?: string; error?: string };
      if (!response.ok || !payload.authorizationUrl) {
        throw new Error(payload.error ?? "Google Drive authorization could not be started.");
      }
      window.location.assign(payload.authorizationUrl);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Google Drive authorization could not be started.");
      setBusyId("");
    }
  }

  function changeSetting(id: string, key: keyof AccountSettings, value: string | number | boolean) {
    setSettings((current) => ({
      ...current,
      [id]: { ...current[id], [key]: value },
    }));
  }

  async function saveSettings(account: DriveAccount) {
    const current = settings[account.id];
    if (!current) return;
    setBusyId(account.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/drive/accounts/${encodeURIComponent(account.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(current),
      });
      const message = await responseError(response, "Account settings could not be saved.");
      if (message) throw new Error(message);
      await loadAccounts();
      setMessage(`Settings saved for ${account.email}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Account settings could not be saved.");
    } finally {
      setBusyId("");
    }
  }

  async function disconnect(account: DriveAccount) {
    const publishedWarning = account.publishedReferenceCount
      ? ` ${account.publishedReferenceCount} file(s) are used by published content and will stop loading until you add this account again.`
      : "";
    const retainedWarning = account.fileCount
      ? ` ${account.fileCount} Drive file(s) will be retained and will not be deleted.`
      : "";
    if (!window.confirm(`Disconnect ${account.email}?${publishedWarning}${retainedWarning}`)) return;
    setBusyId(account.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/drive/accounts/${encodeURIComponent(account.id)}`, { method: "DELETE" });
      const payload = await response.json() as { error?: string; warning?: string };
      if (!response.ok) throw new Error(payload.error ?? "The account could not be disconnected.");
      await loadAccounts();
      setMessage(payload.warning || `${account.email} was disconnected. Its Drive files were not deleted.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The account could not be disconnected.");
    } finally {
      setBusyId("");
    }
  }

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      await loadAccounts();
      setMessage("Google Drive account status and quotas refreshed.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not refresh Google Drive accounts.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="drive-account-manager" aria-labelledby="drive-account-heading">
      <div className="drive-account-header">
        <div>
          <span className="eyebrow">Storage provider</span>
          <h2 id="drive-account-heading">Google Drive accounts</h2>
          <p>Connect authorized accounts, prioritize uploads, and see each account’s independent quota.</p>
        </div>
        <div className="drive-account-header-actions">
          <button type="button" className="secondary-button" onClick={() => void refresh()} disabled={loading}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button type="button" className="primary-button" onClick={() => void connect()} disabled={!configured || !!busyId}>
            <Link2 size={15} /> {accounts.length ? "Connect another account" : "Connect first account"}
          </button>
        </div>
      </div>

      {!configured && (
        <div className="drive-setup-notice" role="status">
          <AlertTriangle size={18} />
          <div>
            <strong>Google Drive is not configured.</strong>
            <span>Set the Google OAuth client values and token-encryption key in the server environment, then restart the app.</span>
          </div>
        </div>
      )}
      {callbackStatus === "connected" && <p className="form-success" role="status">Google Drive account connected.</p>}
      {callbackStatus && callbackStatus !== "connected" && (
        <p className="form-error" role="alert">
          {callbackStatus === "setup-required"
            ? "Google Drive OAuth configuration is incomplete. Check the server environment and restart the app."
            : callbackStatus === "refresh-required"
              ? "Google did not provide offline access. Reconnect and approve the requested Drive permissions."
              : callbackStatus === "authorization-denied"
                ? "Google Drive authorization was canceled."
                : callbackStatus === "invalid-state"
                  ? "The Google Drive authorization state expired or was already used. Try connecting again."
                  : "Google Drive authorization could not be completed. Review the server logs and try again."}
        </p>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p className="form-success" role="status">{message}</p>}

      {summary && (
        <div className="drive-account-summary" aria-label="Google Drive storage overview">
          <article><span>Connected accounts</span><strong>{summary.connectedAccounts}</strong><small>{summary.enabledAccounts} enabled for new uploads</small></article>
          <article><span>Managed files</span><strong>{summary.managedFiles}</strong><small>Originals and generated thumbnails</small></article>
          <article><span>Website storage</span><strong>{formatBytes(summary.managedBytes)}</strong><small>Files tracked by this website</small></article>
        </div>
      )}

      <p className="drive-quota-note">
        Google reports quota per account. Accounts in the same Workspace may share an organization quota, so available storage is shown per account and is never added together.
      </p>

      {loading && accounts.length === 0 && <p className="drive-manager-empty" role="status">Loading connected accounts…</p>}
      {!loading && accounts.length === 0 && (
        <div className="drive-manager-empty">
          <HardDrive size={24} />
          <strong>No Google Drive accounts connected</strong>
          <span>Connect one authorized account to begin. Add more only when you have additional accounts you are authorized to manage.</span>
        </div>
      )}

      <div className="drive-account-list">
        {accounts.map((account) => {
          const current = settings[account.id] ?? {
            priority: account.priority,
            enabled: account.enabled,
            rootFolderName: account.rootFolderName,
          };
          const used = account.storageUsageBytes ?? 0;
          const quotaPercent = account.storageLimitBytes
            ? Math.min(100, Math.round((used / account.storageLimitBytes) * 100))
            : 0;
          const busy = busyId === account.id;
          return (
            <article className="drive-account-card" key={account.id}>
              <div className="drive-account-card-heading">
                <div className="drive-account-identity">
                  <span className="drive-account-icon"><HardDrive size={18} /></span>
                  <div><strong>{account.email}</strong><span>Last synced: {formatDate(account.lastSyncedAt)}</span></div>
                </div>
                <span className={`drive-connection-status ${account.status}`}>
                  {account.status === "connected" ? "Connected" : account.status === "reconnect_required" ? "Reconnect required" : "Disconnected"}
                </span>
              </div>

              <div className="drive-account-quota">
                <div><span>Google account usage</span><strong>{formatBytes(account.storageUsageBytes)} / {account.storageLimitUnreported ? "Unlimited or not reported" : formatBytes(account.storageLimitBytes)}</strong></div>
                {account.storageLimitBytes !== null && <progress max={100} value={quotaPercent} aria-label={`${quotaPercent}% of reported account quota used`} />}
                <small>
                  {account.storageDriveUsageBytes === null
                    ? "Drive-specific usage not reported"
                    : `${formatBytes(account.storageDriveUsageBytes)} used in Drive; ${account.storageAvailableBytes === null ? "available space not reported" : `${formatBytes(account.storageAvailableBytes)} available`}`}
                </small>
              </div>

              <div className="drive-account-stats">
                <span><strong>{account.fileCount}</strong> website files</span>
                <span><strong>{formatBytes(account.managedBytes)}</strong> managed by site</span>
                <span><strong>{account.publishedReferenceCount}</strong> used in published content</span>
              </div>

              <div className="drive-account-settings">
                <label>Upload priority
                  <input type="number" min={1} max={10000} value={current.priority}
                    onChange={(event) => changeSetting(account.id, "priority", Number(event.target.value))}
                    disabled={busy} />
                </label>
                <label>Community root folder
                  <input type="text" maxLength={100} value={current.rootFolderName}
                    onChange={(event) => changeSetting(account.id, "rootFolderName", event.target.value)}
                    disabled={busy} />
                </label>
                <label className="drive-enabled-toggle">
                  <input type="checkbox" checked={current.enabled}
                    onChange={(event) => changeSetting(account.id, "enabled", event.target.checked)}
                    disabled={busy || account.status !== "connected"} />
                  Enable for new uploads
                </label>
              </div>

              <div className="drive-account-actions">
                <button type="button" className="secondary-button" onClick={() => void saveSettings(account)} disabled={busy}>
                  <Save size={14} /> {busy ? "Saving…" : "Save settings"}
                </button>
                {account.status === "reconnect_required" && (
                  <button type="button" className="secondary-button" onClick={() => void connect(account.email)} disabled={!configured || !!busyId}>
                    <RefreshCw size={14} /> Reconnect
                  </button>
                )}
                {account.status !== "disconnected" && (
                  <button type="button" className="danger-button" onClick={() => void disconnect(account)} disabled={busy}>
                    <Unplug size={14} /> Disconnect
                  </button>
                )}
                {account.status === "connected" && <span className="drive-account-ready"><Check size={14} /> Ready for allocation</span>}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
