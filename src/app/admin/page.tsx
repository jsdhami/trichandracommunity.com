import { AdminPanel } from "@/components/admin-panel";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ drive?: string | string[]; login?: string | string[]; view?: string | string[] }>;
}) {
  const params = await searchParams;
  const driveStatus = Array.isArray(params.drive) ? params.drive[0] : params.drive;
  const loginStatus = Array.isArray(params.login) ? params.login[0] : params.login;
  const initialView = Array.isArray(params.view) ? params.view[0] : params.view;
  return (
    <main className="page-main admin-page-main">
      <AdminPanel driveStatus={driveStatus} loginStatus={loginStatus} initialView={initialView} />
    </main>
  );
}
