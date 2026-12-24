import { NextResponse } from "next/server";
import { requireOwnerSession } from "@/lib/admin-api-auth";
import {
  isGoogleDriveConfigured,
  listGoogleDriveAccounts,
  syncGoogleDriveQuota,
} from "@/lib/google-drive";

export const runtime = "nodejs";

export async function GET() {
  const authorization = await requireOwnerSession();
  if ("response" in authorization) return authorization.response;
  const configured = isGoogleDriveConfigured();
  const allAccounts = await listGoogleDriveAccounts();
  let accounts = allAccounts.filter((account) => account.status !== "disconnected");
  if (configured) {
    for (const account of accounts) {
      if (account.status !== "connected") continue;
      try {
        await syncGoogleDriveQuota(account.id);
      } catch (error) {
        console.warn(`Could not refresh Google Drive quota for ${account.email}.`, error);
      }
    }
    accounts = (await listGoogleDriveAccounts()).filter((account) => account.status !== "disconnected");
  }

  return NextResponse.json({
    configured,
    accounts: accounts.map((account) => ({
      id: account.id,
      email: account.email,
      status: account.status,
      priority: account.priority,
      enabled: !!account.enabled,
      rootFolderName: account.root_folder_name,
      storageUsageBytes: account.storage_usage_bytes,
      storageDriveUsageBytes: account.storage_drive_usage_bytes,
      storageLimitBytes: account.storage_limit_bytes,
      storageAvailableBytes: account.storage_limit_bytes === null || account.storage_usage_bytes === null
        ? null
        : Math.max(0, account.storage_limit_bytes - account.storage_usage_bytes),
      storageLimitUnreported: account.storage_limit_bytes === null,
      fileCount: account.file_count,
      managedBytes: account.managed_bytes,
      publishedReferenceCount: account.published_reference_count,
      lastSyncedAt: account.last_synced_at,
    })),
    summary: {
      connectedAccounts: accounts.filter((account) => account.status === "connected").length,
      enabledAccounts: accounts.filter((account) => account.status === "connected" && account.enabled).length,
      managedFiles: allAccounts.reduce((count, account) => count + account.file_count, 0),
      managedBytes: allAccounts.reduce((count, account) => count + account.managed_bytes, 0),
    },
  });
}
