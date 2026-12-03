import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { UserStatusAction } from "@/components/admin/admin-actions";
import {
  Card,
  PageHeader,
  PageSkeleton,
  UserAvatar,
} from "@/components/app/ui";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { ROUTES } from "@/constants/routes";
import { requireAdminPage } from "@/lib/auth/dal";
import { listUsers } from "@/lib/data/admin";
import { formatFullDate } from "@/utils/date";

export const metadata: Metadata = { title: "Users" };

type Search = Promise<{ q?: string; status?: string; page?: string }>;

async function Content({ searchParams }: { searchParams: Search }) {
  const me = await requireAdminPage();
  const sp = await searchParams;
  const status =
    sp.status === "SUSPENDED" || sp.status === "ACTIVE" ? sp.status : undefined;
  const { rows, page, totalPages, total } = await listUsers({
    q: sp.q,
    status,
    page: sp.page,
  });
  const qs = (p: number) =>
    `?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(status ? { status } : {}), page: String(p) })}`;

  return (
    <Card>
      <form className="mb-4 flex flex-wrap gap-3" action={ROUTES.adminUsers}>
        <input
          name="q"
          defaultValue={sp.q}
          placeholder="Search name, email, username"
          className="min-w-64 flex-1 rounded-lg px-3 py-2 text-sm shadow-xs ring-1 ring-primary outline-hidden ring-inset focus:ring-2 focus:ring-brand"
        />
        <select
          name="status"
          defaultValue={status ?? ""}
          className="rounded-lg px-3 py-2 text-sm shadow-xs ring-1 ring-primary ring-inset"
        >
          <option value="">All</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
        <Button type="submit" color="secondary" size="sm">
          Filter
        </Button>
      </form>
      <p className="mb-2 text-sm text-tertiary">{total} users</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-tertiary">
            <tr>
              <th className="py-2 font-medium">User</th>
              <th className="py-2 font-medium">Status</th>
              <th className="py-2 font-medium">Skills</th>
              <th className="py-2 font-medium">Requests</th>
              <th className="py-2 font-medium">Joined</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-secondary">
            {rows.map((u) => (
              <tr key={u.id}>
                <td className="py-3">
                  <Link
                    href={ROUTES.profile(u.username)}
                    className="flex items-center gap-2"
                  >
                    <UserAvatar name={u.name} src={u.avatarUrl} size="sm" />
                    <span className="flex flex-col">
                      <span className="font-medium text-primary">
                        {u.name}{" "}
                        {u.role === "ADMIN" && (
                          <span className="text-xs text-brand-secondary">
                            admin
                          </span>
                        )}
                      </span>
                      <span className="text-tertiary">{u.email}</span>
                    </span>
                  </Link>
                </td>
                <td className="py-3">
                  <Badge
                    type="pill-color"
                    size="sm"
                    color={
                      u.status === "SUSPENDED"
                        ? "error"
                        : u.emailVerifiedAt
                          ? "success"
                          : "warning"
                    }
                  >
                    {u.status === "SUSPENDED"
                      ? "Suspended"
                      : u.emailVerifiedAt
                        ? "Active"
                        : "Unverified"}
                  </Badge>
                </td>
                <td className="py-3 text-secondary">{u._count.offers}</td>
                <td className="py-3 text-secondary">
                  {u._count.requestsSent + u._count.requestsReceived}
                </td>
                <td className="py-3 text-tertiary">
                  {formatFullDate(u.createdAt)}
                </td>
                <td className="py-3 text-right">
                  {u.id !== me.id && u.role !== "ADMIN" && (
                    <UserStatusAction
                      userId={u.id}
                      status={u.status}
                      name={u.name}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <Button
            color="secondary"
            size="sm"
            href={qs(page - 1)}
            isDisabled={page <= 1}
          >
            Previous
          </Button>
          <span className="text-sm text-tertiary">
            Page {page} of {totalPages}
          </span>
          <Button
            color="secondary"
            size="sm"
            href={qs(page + 1)}
            isDisabled={page >= totalPages}
          >
            Next
          </Button>
        </div>
      )}
    </Card>
  );
}

export default function AdminUsersPage({
  searchParams,
}: {
  searchParams: Search;
}) {
  return (
    <>
      <PageHeader
        title="Users"
        description="Suspending a user signs them out everywhere and cancels their upcoming sessions."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
