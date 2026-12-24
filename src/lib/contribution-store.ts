import { executeSql, getDatabase, queryAll, queryOne, withTransaction } from "@/lib/database";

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

export async function createContribution(record: Omit<ContributionRecord, "reviewedAt">) {
  const database = await getDatabase();
  await executeSql(
    database,
    `INSERT INTO contributions (id, name, email, type, title, details, status, submitted_at)
     VALUES (@id, @name, @email, @type, @title, @details, @status, @submittedAt)`,
    {
      id: record.id,
      name: record.name,
      email: record.email,
      type: record.type,
      title: record.title,
      details: record.details,
      status: record.status,
      submittedAt: record.submittedAt,
    },
  );
}

export async function getContributions(): Promise<ContributionRecord[]> {
  const database = await getDatabase();
  const rows = await queryAll<StoredContribution>(
    database,
    `SELECT id, name, email, type, title, details, status, submitted_at, reviewed_at
     FROM contributions
     ORDER BY submitted_at DESC`,
  );
  return rows.map(mapContribution);
}

export async function recordContributionReview(id: string, status: Exclude<ContributionStatus, "pending-review">) {
  const database = await getDatabase();
  return withTransaction(database, async (transaction) => {
    const contribution = await queryOne<{ status: ContributionStatus }>(
      transaction,
      "SELECT status FROM contributions WHERE id = ?",
      [id],
    );
    if (!contribution) return "not-found";
    if (contribution.status !== "pending-review") return "already-reviewed";
    await executeSql(
      transaction,
      `UPDATE contributions
       SET status = ?, reviewed_at = ?
       WHERE id = ? AND status = 'pending-review'`,
      [status, new Date().toISOString(), id],
    );
    return "updated";
  });
}
