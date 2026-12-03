"use client";

import { useState } from "react";
import { blockUser, fileReport, unblockUser } from "@/actions/safety";
import { ReasonDialog } from "@/components/app/reason-dialog";
import { Dropdown } from "@/components/base/dropdown/dropdown";
import { Select } from "@/components/base/select/select";
import { REPORT_REASONS } from "@/constants/app";
import { useDisclosure } from "@/hooks/use-disclosure";
import { useServerAction } from "@/hooks/use-server-action";

/** Report / block for a profile. Report also works for a project or an offer via `targetType`. */
export function SafetyMenu({
  targetType,
  targetId,
  userId,
  iBlocked,
  name,
}: {
  targetType: "USER" | "PROJECT";
  targetId: string;
  userId?: string;
  iBlocked?: boolean;
  name: string;
}) {
  const reportDlg = useDisclosure();
  const blockDlg = useDisclosure();
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const report = useServerAction(fileReport);
  const block = useServerAction(blockUser);
  const unblock = useServerAction(unblockUser);

  return (
    <>
      <Dropdown.Root>
        <Dropdown.DotsButton aria-label="More actions" />
        <Dropdown.Popover className="w-48">
          <Dropdown.Menu
            onAction={(key) => {
              if (key === "report") reportDlg.open();
              if (key === "block") blockDlg.open();
              if (key === "unblock" && userId) unblock.run(userId);
            }}
          >
            <Dropdown.Item id="report" label="Report" />
            {userId && !iBlocked && (
              <Dropdown.Item id="block" label={`Block ${name}`} />
            )}
            {userId && iBlocked && (
              <Dropdown.Item id="unblock" label={`Unblock ${name}`} />
            )}
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown.Root>

      <ReasonDialog
        isOpen={reportDlg.isOpen}
        onOpenChange={reportDlg.onOpenChange}
        title="Report"
        description="Admins review every report. The person isn't told who reported them."
        confirmLabel="Send report"
        isPending={report.isPending}
        placeholder="What happened? (optional)"
        onConfirm={(details) =>
          report
            .run({ targetType, targetId, reason, details })
            .then(reportDlg.close)
        }
      >
        <Select
          label="Reason"
          selectedKey={reason}
          onSelectionChange={(k) => setReason(String(k))}
          items={REPORT_REASONS.map((r) => ({ id: r, label: r }))}
        >
          {(item) => <Select.Item id={item.id} label={item.label} />}
        </Select>
      </ReasonDialog>

      <ReasonDialog
        isOpen={blockDlg.isOpen}
        onOpenChange={blockDlg.onOpenChange}
        title={`Block ${name}?`}
        description="You won't see each other in search, and neither of you can send requests or messages. Pending requests between you are cancelled."
        confirmLabel="Block"
        destructive
        isPending={block.isPending}
        onConfirm={async () => {
          if (userId) await block.run(userId);
          blockDlg.close();
        }}
      />
    </>
  );
}
