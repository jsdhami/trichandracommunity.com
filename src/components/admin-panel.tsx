"use client";

import {
  ArrowRight,
  BookOpen,
  HardDrive,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  LogIn,
  LogOut,
  ShieldCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminEditorManager } from "@/components/admin-editor-manager";
import { AdminProfileAvatar } from "@/components/admin-profile-avatar";
import { CatalogManager } from "@/components/catalog-manager";
import { GoogleDriveManager } from "@/components/google-drive-manager";
import { MediaLibrary } from "@/components/media-library";

type Contribution = {
  id: string;
  name: string;
  email: string;
  type: string;
  title: string;
  details: string;
  status: "pending-review" | "accepted" | "declined";
  submittedAt: string;
};

type AdminSession = {
  authenticated: boolean;
  googleLoginEnabled: boolean;
  identity: {
    email: string;
    provider: "google";
    role: "owner" | "editor";
    permissions: Array<"content" | "media" | "submissions">;
    profile: { displayName: string; title: string; bio: string; avatarUrl: string; updatedAt: string };
  } | null;
  configurationError?: string;
};

const adminNavigation = [
  { id: "overview", label: "Overview", title: "Dashboard overview", description: "A quick view of your community workspace.", icon: LayoutDashboard },
  { id: "contributions", label: "Submissions", title: "Community submissions", description: "Review and track incoming contributions.", icon: Inbox, permission: "submissions" },
  { id: "content", label: "Content", title: "Content studio", description: "Create and maintain the public academic catalog.", icon: BookOpen, permission: "content" },
  { id: "media", label: "Media library", title: "Media library", description: "Organize images, PDFs, and academic documents.", icon: ImageIcon, permission: "media" },
  { id: "storage", label: "Drive storage", title: "Google Drive storage", description: "Manage connected accounts and upload allocation.", icon: HardDrive, ownerOnly: true },
  { id: "editors", label: "Team access", title: "Team access", description: "Manage who can access the editorial workspace.", icon: Users, ownerOnly: true },
] as const;

type AdminView = (typeof adminNavigation)[number]["id"];
type AdminRole = NonNullable<AdminSession["identity"]>["role"];
type SubmissionFilter = "all" | Contribution["status"];

const loginMessages: Record<string, string> = {
  "google-signed-in": "You are signed in with Google.",
  "google-setup-required": "Google sign-in is unavailable. Check the server OAuth settings and owner/editor access.",
  "google-denied": "Google sign-in was canceled.",
  "google-invalid-state": "The Google sign-in expired or could not be verified. Try again.",
  "google-not-authorized": "You are not allowed to access the admin dashboard. Ask the site owner to grant editor access.",
  "google-failed": "Google sign-in could not be completed. Try again or contact the site owner.",
};

const submissionFilters: Array<{ id: SubmissionFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "pending-review", label: "Needs review" },
  { id: "accepted", label: "Accepted" },
  { id: "declined", label: "Declined" },
];

function canUsePermission(
  identity: AdminSession["identity"],
  permission: "content" | "media" | "submissions",
) {
  return identity?.role === "owner" || !!identity?.permissions.includes(permission);
}

function resolveAdminView(value: string | null | undefined, identity: AdminSession["identity"]): AdminView {
  const page = adminNavigation.find((item) => item.id === value);
  if (!page ||
      ("ownerOnly" in page && page.ownerOnly && identity?.role !== "owner") ||
      ("permission" in page && !canUsePermission(identity, page.permission))) return "overview";
  return page.id;
}

function formatSubmittedAt(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function contributionKind(type: string) {
  return type.replaceAll("-", " ");
}

export function AdminPanel({
  driveStatus,
  loginStatus = "",
  initialView,
}: {
  driveStatus?: string;
  loginStatus?: string;
  initialView?: string;
}) {
  const [session, setSession] = useState<AdminSession | null>(null);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [activeView, setActiveView] = useState<AdminView>("overview");
  const [visitedViews, setVisitedViews] = useState<AdminView[]>(["overview"]);
  const [submissionFilter, setSubmissionFilter] = useState<SubmissionFilter>("all");
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadContributions() {
    const response = await fetch("/api/admin/contributions");
    const payload = (await response.json()) as { contributions?: Contribution[]; error?: string };
    if (!response.ok) throw new Error(payload.error ?? "Could not load the review queue.");
    setContributions(payload.contributions ?? []);
  }

  useEffect(() => {
    let active = true;
    async function checkSession() {
      try {
        const response = await fetch("/api/admin/session", { cache: "no-store" });
        const result = await response.json() as AdminSession;
        if (!response.ok) throw new Error("Could not check the admin session.");
        if (!active) return;
        setSession(result);
        if (result.configurationError) setError(result.configurationError);
        const nextView = resolveAdminView(initialView, result.identity);
        setActiveView(nextView);
        setVisitedViews((current) => current.includes(nextView) ? current : [...current, nextView]);
        if (result.authenticated && canUsePermission(result.identity, "submissions")) await loadContributions();
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load the admin dashboard.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void checkSession();
    return () => { active = false; };
  }, [initialView]);

  useEffect(() => {
    if (!loginStatus) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("login");
    window.history.replaceState({}, "", url);
  }, [loginStatus]);

  const identity = session?.identity ?? null;
  const role = identity?.role ?? null;

  useEffect(() => {
    function syncViewFromUrl() {
      const requestedView = new URL(window.location.href).searchParams.get("view");
      const nextView = resolveAdminView(requestedView, identity);
      setActiveView(nextView);
      setVisitedViews((current) => current.includes(nextView) ? current : [...current, nextView]);
    }
    window.addEventListener("popstate", syncViewFromUrl);
    return () => window.removeEventListener("popstate", syncViewFromUrl);
  }, [identity]);

  function navigateToView(view: AdminView) {
    const nextView = resolveAdminView(view, identity);
    if (nextView === activeView) return;
    setActiveView(nextView);
    setVisitedViews((current) => current.includes(nextView) ? current : [...current, nextView]);
    const url = new URL(window.location.href);
    url.searchParams.set("view", nextView);
    window.history.pushState({ adminView: nextView }, "", url);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function review(contribution: Contribution, status: "accepted" | "declined") {
    setBusyId(contribution.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/contributions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: contribution.id, status }),
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not update the contribution.");
      setContributions((current) => current.map((entry) => entry.id === contribution.id ? { ...entry, status } : entry));
      setMessage(`Marked “${contribution.title}” as ${status}. This does not publish it.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update the contribution.");
    } finally {
      setBusyId("");
    }
  }

  async function logout() {
    const response = await fetch("/api/admin/session", { method: "DELETE" });
    if (!response.ok) {
      setError("Could not sign out. Please try again.");
      return;
    }
    setSession((current) => current ? { ...current, authenticated: false, identity: null } : current);
    setContributions([]);
    setActiveView("overview");
    setMessage("");
    setError("");
  }

  const pendingCount = contributions.filter((contribution) => contribution.status === "pending-review").length;
  const reviewedCount = contributions.length - pendingCount;
  const filteredContributions = submissionFilter === "all"
    ? contributions
    : contributions.filter((contribution) => contribution.status === submissionFilter);
  const navigation = adminNavigation.filter((item) =>
    (!("ownerOnly" in item && item.ownerOnly) || role === "owner") &&
    (!("permission" in item) || canUsePermission(identity, item.permission)),
  );
  const activePage = adminNavigation.find((item) => item.id === activeView) ?? adminNavigation[0];
  const firstName = identity?.profile.displayName.split(/\s+/)[0] || identity?.email.split("@")[0] || "there";

  if (loading) {
    return <div className="admin-loading-screen" role="status"><span className="admin-loading-mark"><ShieldCheck size={22} /></span><strong>Opening your workspace…</strong></div>;
  }

  if (!session?.authenticated || !session.identity) {
    return (
      <div className="admin-login-screen">
        <div className="admin-login-brand">
          <Link href="/" className="admin-console-brand">
            <span className="admin-brand-mark"><ShieldCheck size={21} /></span>
            <span><strong>Tri-Chandra</strong><small>Community workspace</small></span>
          </Link>
          <Link href="/" className="admin-back-link">Back to website <ArrowRight size={14} /></Link>
        </div>
        <div className="admin-login-content">
          <div className="admin-login-card">
            <span className="admin-login-icon" aria-hidden="true"><ShieldCheck size={23} /></span>
            <span className="eyebrow">Secure administrator access</span>
            <h1>Sign in to your workspace</h1>
            <p>Use your authorized Google account to continue. Only the owner and approved editors can access this dashboard.</p>
            <form className="admin-google-login-form" method="get" action="/api/admin/auth/google">
              <button className="primary-button admin-google-login" type="submit">
                <LogIn size={17} /> Continue with Google
              </button>
            </form>
            {session && !session.googleLoginEnabled && <p className="form-error" role="status">Google sign-in is not configured. Contact the site owner.</p>}
            {loginStatus && loginMessages[loginStatus] && (
              <p className={loginStatus === "google-signed-in" ? "form-success" : "form-error"} role="status">{loginMessages[loginStatus]}</p>
            )}
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="admin-login-card-footer"><ShieldCheck size={14} /> Your Google password is never shared with this website.</div>
          </div>
        </div>
      </div>
    );
  }

  function renderContributionCard(contribution: Contribution) {
    return (
      <article className="admin-contribution-card" key={contribution.id}>
        <div className="admin-contribution-card-main">
          <div className="admin-contribution-card-meta">
            <span className={`status-pill ${contribution.status}`}>{contribution.status.replace("-", " ")}</span>
            <span>{contributionKind(contribution.type)}</span>
            <time dateTime={contribution.submittedAt}>{formatSubmittedAt(contribution.submittedAt)}</time>
          </div>
          <h3>{contribution.title}</h3>
          <p>{contribution.details}</p>
          <div className="admin-contribution-contact">{contribution.name} · <a href={`mailto:${contribution.email}`}>{contribution.email}</a></div>
        </div>
        {contribution.status === "pending-review" && (
          <div className="admin-contribution-actions">
            <button className="secondary-button" type="button" disabled={!!busyId} onClick={() => void review(contribution, "declined")}>
              {busyId === contribution.id ? "Saving…" : "Decline"}
            </button>
            <button className="primary-button" type="button" disabled={!!busyId} onClick={() => void review(contribution, "accepted")}>
              {busyId === contribution.id ? "Saving…" : "Accept"}
            </button>
          </div>
        )}
      </article>
    );
  }

  return (
    <div className="admin-console">
      <aside className="admin-sidebar">
        <Link href="/" className="admin-console-brand">
          <span className="admin-brand-mark"><ShieldCheck size={21} /></span>
          <span><strong>Tri-Chandra</strong><small>Community workspace</small></span>
        </Link>
        <span className="admin-nav-caption">Workspace</span>
        <nav className="admin-sidebar-nav" aria-label="Admin workspace">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button
              className={`admin-nav-item${activeView === id ? " is-active" : ""}`}
              type="button"
              key={id}
              aria-current={activeView === id ? "page" : undefined}
              onClick={() => navigateToView(id)}
            >
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
              {id === "contributions" && pendingCount > 0 && <span className="admin-nav-count">{pendingCount}</span>}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-footer">
          <span className="admin-sidebar-secure"><ShieldCheck size={15} /> Private workspace</span>
          <Link href="/">Return to public site <ArrowRight size={14} /></Link>
        </div>
      </aside>

      <div className="admin-console-main">
        <header className="admin-console-header">
          <div className="admin-console-heading">
            <div className="admin-console-breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><strong>{activePage.label}</strong></div>
            <h1>{activePage.title}</h1>
            <p>{activePage.description}</p>
          </div>
          <div className="admin-user-actions">
            <div className="admin-user-chip">
              <AdminProfileAvatar
                name={session.identity.profile.displayName || session.identity.email}
                avatarUrl={session.identity.profile.avatarUrl}
                size={38}
              />
              <span>
                <strong>{session.identity.profile.displayName || session.identity.email}</strong>
                <small className="admin-user-email">{session.identity.email}</small>
                <small className={`admin-role-badge ${session.identity.role}`}>{session.identity.role}</small>
              </span>
            </div>
            <button className="secondary-button admin-signout" type="button" onClick={() => void logout()}><LogOut size={15} /> Sign out</button>
          </div>
        </header>

        {loginStatus === "google-signed-in" && <p className="form-success admin-global-notice" role="status">{loginMessages[loginStatus]}</p>}
        {message && <p className="form-success admin-global-notice" role="status">{message}</p>}
        {error && <p className="form-error admin-global-notice" role="alert">{error}</p>}

        <div className="admin-view-content">
          {visitedViews.map((view) => (
            <section className="admin-view-screen" id={`admin-view-${view}`} key={view} hidden={activeView !== view}>
              {view === "overview" && (
                <div className="admin-dashboard-overview">
                  <section className="admin-welcome-panel">
                    <div>
                      <span className="eyebrow">Your workspace at a glance</span>
                      <h2>Welcome back, {firstName}</h2>
                      <p>Keep academic resources accurate, accessible, and up to date.</p>
                    </div>
                    {canUsePermission(identity, "content") && (
                      <button className="primary-button" type="button" onClick={() => navigateToView("content")}>
                        Create content <ArrowRight size={15} />
                      </button>
                    )}
                  </section>

                  {canUsePermission(identity, "submissions") && <div className="admin-stat-grid">
                    <article className="admin-stat-card">
                      <span className="admin-stat-icon submissions"><Inbox size={18} /></span>
                      <span className="admin-stat-label">Total submissions</span>
                      <strong>{contributions.length}</strong>
                      <small>All community contributions</small>
                    </article>
                    <article className="admin-stat-card">
                      <span className="admin-stat-icon pending"><Inbox size={18} /></span>
                      <span className="admin-stat-label">Needs review</span>
                      <strong>{pendingCount}</strong>
                      <small>Waiting for an editorial decision</small>
                    </article>
                    <article className="admin-stat-card">
                      <span className="admin-stat-icon reviewed"><ShieldCheck size={18} /></span>
                      <span className="admin-stat-label">Reviewed</span>
                      <strong>{reviewedCount}</strong>
                      <small>Accepted or declined</small>
                    </article>
                  </div>}

                  <div className={`admin-overview-columns${canUsePermission(identity, "submissions") ? "" : " has-single"}`}>
                    {canUsePermission(identity, "submissions") && <section className="admin-panel-card">
                      <div className="admin-panel-card-heading">
                        <div><span className="eyebrow">Community activity</span><h2>Recent submissions</h2></div>
                        <button className="admin-text-action" type="button" onClick={() => navigateToView("contributions")}>View all <ArrowRight size={14} /></button>
                      </div>
                      {contributions.length ? (
                        <div className="admin-recent-list">
                          {contributions.slice(0, 5).map((contribution) => (
                            <button className="admin-recent-item" type="button" key={contribution.id} onClick={() => navigateToView("contributions")}>
                              <span className={`admin-recent-dot ${contribution.status}`} />
                              <span className="admin-recent-copy"><strong>{contribution.title}</strong><small>{contribution.name} · {contributionKind(contribution.type)}</small></span>
                              <time dateTime={contribution.submittedAt}>{formatSubmittedAt(contribution.submittedAt)}</time>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="admin-overview-empty"><Inbox size={19} /><p>No community submissions yet.</p></div>
                      )}
                    </section>}

                    {(canUsePermission(identity, "content") || canUsePermission(identity, "media") || role === "owner") && <section className="admin-panel-card admin-quick-actions">
                      <div className="admin-panel-card-heading">
                        <div><span className="eyebrow">Shortcuts</span><h2>Quick actions</h2></div>
                      </div>
                      {canUsePermission(identity, "content") && <button type="button" onClick={() => navigateToView("content")}><span><BookOpen size={16} /></span><strong>Manage catalog</strong><ArrowRight size={15} /></button>}
                      {canUsePermission(identity, "media") && <button type="button" onClick={() => navigateToView("media")}><span><ImageIcon size={16} /></span><strong>Open media library</strong><ArrowRight size={15} /></button>}
                      {role === "owner" && <button type="button" onClick={() => navigateToView("storage")}><span><HardDrive size={16} /></span><strong>Manage Drive storage</strong><ArrowRight size={15} /></button>}
                    </section>}
                  </div>
                </div>
              )}

              {view === "contributions" && (
                <div className="admin-section-page">
                  <div className="admin-section-toolbar">
                    <div><h2>Submission inbox</h2><p>Review community suggestions and record follow-up decisions.</p></div>
                    <span className="admin-section-total">{filteredContributions.length} {filteredContributions.length === 1 ? "submission" : "submissions"}</span>
                  </div>
                  <div className="admin-filter-tabs" role="group" aria-label="Filter submissions">
                    {submissionFilters.map((filter) => (
                      <button
                        type="button"
                        key={filter.id}
                        className={submissionFilter === filter.id ? "is-active" : ""}
                        aria-pressed={submissionFilter === filter.id}
                        onClick={() => setSubmissionFilter(filter.id)}
                      >
                        {filter.label}
                        {filter.id === "pending-review" && pendingCount > 0 && <span>{pendingCount}</span>}
                      </button>
                    ))}
                  </div>
                  {filteredContributions.length ? (
                    <div className="admin-contribution-list">{filteredContributions.map(renderContributionCard)}</div>
                  ) : (
                    <div className="admin-panel-card admin-overview-empty"><Inbox size={22} /><h3>{contributions.length ? "No submissions in this view" : "Your inbox is clear"}</h3><p>New community submissions will appear here for review.</p></div>
                  )}
                </div>
              )}

              {view === "content" && <CatalogManager canManageMedia={canUsePermission(identity, "media")} />}
              {view === "media" && <MediaLibrary mode="manage" />}
              {view === "storage" && role === "owner" && <GoogleDriveManager callbackStatus={driveStatus} />}
              {view === "editors" && role === "owner" && (
                <AdminEditorManager onOwnerProfileChange={(profile) => {
                  setSession((current) => current?.identity
                    ? { ...current, identity: { ...current.identity, profile: { ...current.identity.profile, ...profile } } }
                    : current);
                }} />
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
