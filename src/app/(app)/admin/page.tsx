import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, PageHeader, PageSkeleton, Stat } from "@/components/app/ui";
import { Button } from "@/components/base/buttons/button";
import { STATUS_LABEL } from "@/constants/requests";
import { ROUTES } from "@/constants/routes";
import type { RequestStatus } from "@/generated/prisma/enums";
import { requireAdminPage } from "@/lib/auth/dal";
import { getAdminOverview } from "@/lib/data/admin";

export const metadata: Metadata = { title: "Admin" };

function Bars({
  rows,
}: {
  rows: { label: string; value: number; sub?: string }[];
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.label} className="flex flex-col gap-1">
          <div className="flex justify-between text-sm">
            <span className="font-medium text-secondary">{r.label}</span>
            <span className="text-tertiary">{r.sub ?? r.value}</span>
          </div>
          <div className="h-2 rounded-full bg-secondary">
            <div
              className="h-2 rounded-full bg-brand-solid"
              style={{ width: `${(r.value / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

async function Content() {
  await requireAdminPage();
  const o = await getAdminOverview();
  const statuses: RequestStatus[] = [
    "REQUESTED",
    "ACCEPTED",
    "SCHEDULED",
    "COMPLETED",
    "DECLINED",
    "CANCELLED",
    "EXPIRED",
    "NO_SHOW",
  ];
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label="Users"
          value={o.users}
          hint={`${o.verified} verified · ${o.onboarded} onboarded`}
        />
        <Stat
          label="Requests"
          value={o.totalRequests}
          hint={`${o.statusCounts.COMPLETED ?? 0} completed`}
        />
        <Stat
          label="Completion rate"
          value={
            o.completionRate === null
              ? "–"
              : `${Math.round(o.completionRate * 100)}%`
          }
          hint="completed ÷ (completed + cancelled + no-show)"
        />
        <Stat
          label="Open reports"
          value={o.openReports}
          hint={`${o.pendingSkills} skills to review · ${o.suspended} suspended`}
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Sessions by status">
          <Bars
            rows={statuses.map((s) => ({
              label: STATUS_LABEL[s],
              value: o.statusCounts[s] ?? 0,
            }))}
          />
        </Card>
        <Card title="Most-offered skills">
          <Bars
            rows={o.topSkills.map((s) => ({
              label: s.name,
              value: s.count,
              sub: `${s.count} teachers`,
            }))}
          />
        </Card>
        <Card
          title="Skill demand gaps"
          description="Wanted skills with too few teachers. Good topics for clubs and workshops."
          className="lg:col-span-2"
        >
          <table className="w-full text-left text-sm">
            <thead className="text-tertiary">
              <tr>
                <th className="py-2 font-medium">Skill</th>
                <th className="py-2 font-medium">Learners</th>
                <th className="py-2 font-medium">Teachers</th>
                <th className="py-2 font-medium">Gap</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-secondary">
              {o.demand.map((d) => (
                <tr key={d.skillId}>
                  <td className="py-2 font-medium text-primary">{d.name}</td>
                  <td className="py-2 text-secondary">{d.learners}</td>
                  <td className="py-2 text-secondary">{d.teachers}</td>
                  <td
                    className={
                      d.gap > 0
                        ? "py-2 font-semibold text-error-primary"
                        : "py-2 text-tertiary"
                    }
                  >
                    {d.gap > 0 ? `+${d.gap}` : d.gap}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </>
  );
}

export default function AdminPage() {
  return (
    <>
      <PageHeader
        title="Admin overview"
        actions={
          <>
            <Button color="secondary" href={ROUTES.adminAudit}>
              Audit log
            </Button>
            <Button color="secondary" href={ROUTES.adminSettings}>
              Settings
            </Button>
          </>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
