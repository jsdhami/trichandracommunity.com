import { getDatabase } from "@/lib/database";

export type ContributionStatus = "pending-review" | "accepted" | "declined";

export type ContributionRecord = {
  id: string;
  name: string;
  email: string;
  type: string;
  title: string;
  details: string;
  status: ContributionStatus;
  submittedAt: string;
  reviewedAt: string | null;
};

type StoredContribution = {
  id: string;
  name: string;
  email: string;
  type: string;
  title: string;
  details: string;
  status: ContributionStatus;
  submitted_at: string;
  reviewed_at: string | null;
};

function mapContribution(record: StoredContribution): ContributionRecord {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    type: record.type,
    title: record.title,
    details: record.details,
    status: record.status,
    submittedAt: record.submitted_at,
    reviewedAt: record.reviewed_at,
  };
}

export function createContribution(record: Omit<ContributionRecord, "reviewedAt">) {
  getDatabase().prepare(`
    INSERT INTO contributions (id, name, email, type, title, details, status, submitted_at)
    VALUES (@id, @name, @email, @type, @title, @details, @status, @submittedAt)
  `).run(record);
}

export function getContributions(): ContributionRecord[] {
  const rows = getDatabase().prepare(`
    SELECT id, name, email, type, title, details, status, submitted_at, reviewed_at
    FROM contributions
    ORDER BY submitted_at DESC
  `).all() as StoredContribution[];
  return rows.map(mapContribution);
}

export function recordContributionReview(id: string, status: Exclude<ContributionStatus, "pending-review">) {
  const database = getDatabase();
  return database.transaction(() => {
    const contribution = database.prepare("SELECT status FROM contributions WHERE id = ?").get(id) as { status: ContributionStatus } | undefined;
    if (!contribution) return "not-found";
    if (contribution.status !== "pending-review") return "already-reviewed";
    database.prepare(`
      UPDATE contributions
      SET status = ?, reviewed_at = ?
      WHERE id = ? AND status = 'pending-review'
    `).run(status, new Date().toISOString(), id);
    return "updated";
  })();
}
