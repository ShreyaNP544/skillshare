import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, PageHeader, PageSkeleton } from "@/components/app/ui";
import { requireAdminPage } from "@/lib/auth/dal";
import { listAudit } from "@/lib/data/admin";
import { formatFullDate, formatTime } from "@/utils/date";

export const metadata: Metadata = { title: "Audit log" };

async function Content() {
  await requireAdminPage();
  const { rows } = await listAudit();
  return (
    <Card>
      {rows.length === 0 ? (
        <p className="text-sm text-tertiary">No admin actions yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-tertiary">
              <tr>
                <th className="py-2 font-medium">When</th>
                <th className="py-2 font-medium">Admin</th>
                <th className="py-2 font-medium">Action</th>
                <th className="py-2 font-medium">Target</th>
                <th className="py-2 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-secondary">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="py-2 whitespace-nowrap text-tertiary">
                    {formatFullDate(r.createdAt)} {formatTime(r.createdAt)}
                  </td>
                  <td className="py-2 text-secondary">
                    {r.actor?.name ?? "–"}
                  </td>
                  <td className="py-2 font-mono text-xs text-primary">
                    {r.action}
                  </td>
                  <td className="py-2 text-secondary">
                    {r.targetType}
                    {r.targetId && (
                      <span className="text-tertiary">
                        {" "}
                        · {r.targetId.slice(0, 8)}
                      </span>
                    )}
                  </td>
                  <td className="max-w-xs truncate py-2 font-mono text-xs text-tertiary">
                    {r.meta ? JSON.stringify(r.meta) : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default function AuditPage() {
  return (
    <>
      <PageHeader
        title="Audit log"
        description="Every admin action, including each time contact details were viewed."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
