import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ResolveReport } from "@/components/admin/admin-actions";
import { Card, EmptyNote, PageHeader, PageSkeleton } from "@/components/app/ui";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { ROUTES } from "@/constants/routes";
import { requireAdminPage } from "@/lib/auth/dal";
import { listReports } from "@/lib/data/admin";
import { timeAgo } from "@/utils/date";

export const metadata: Metadata = { title: "Reports" };

type Search = Promise<{ status?: string }>;

async function Content({ searchParams }: { searchParams: Search }) {
  await requireAdminPage();
  const raw = (await searchParams).status;
  const status = raw === "RESOLVED" || raw === "DISMISSED" ? raw : "OPEN";
  const reports = await listReports(status);
  return (
    <>
      <div className="flex gap-2">
        {(["OPEN", "RESOLVED", "DISMISSED"] as const).map((s) => (
          <Button
            key={s}
            size="sm"
            color={s === status ? "primary" : "secondary"}
            href={`${ROUTES.adminReports}?status=${s}`}
          >
            {s.charAt(0) + s.slice(1).toLowerCase()}
          </Button>
        ))}
      </div>
      {reports.length === 0 ? (
        <EmptyNote title="No reports here" />
      ) : (
        <div className="flex flex-col gap-4">
          {reports.map((r) => (
            <Card key={r.id}>
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge type="color" size="sm" color="error">
                      {r.reason}
                    </Badge>
                    <Badge type="color" size="sm" color="gray">
                      {r.targetType.replace("_", " ").toLowerCase()}
                    </Badge>
                    <span className="text-sm text-tertiary">
                      by {r.reporter.name} · {timeAgo(r.createdAt)}
                    </span>
                  </div>
                  <p className="text-md font-medium text-primary">
                    {r.target.href ? (
                      <Link href={r.target.href} className="hover:underline">
                        {r.target.text}
                      </Link>
                    ) : (
                      r.target.text
                    )}
                    {r.target.extra && (
                      <span className="ml-2 text-sm text-tertiary">
                        ({r.target.extra})
                      </span>
                    )}
                  </p>
                  {r.details && (
                    <p className="text-sm text-secondary">{r.details}</p>
                  )}
                  {r.resolution && (
                    <p className="text-sm text-tertiary">
                      {r.status.toLowerCase()} by {r.resolvedBy?.name}:{" "}
                      {r.resolution}
                    </p>
                  )}
                </div>
                {r.status === "OPEN" && (
                  <ResolveReport reportId={r.id} targetType={r.targetType} />
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

export default function AdminReportsPage({
  searchParams,
}: {
  searchParams: Search;
}) {
  return (
    <>
      <PageHeader
        title="Reports"
        description="Contact details are only visible here, per report, and each view is logged."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
