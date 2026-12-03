"use client";

import {
  Lock01,
  Mail01,
  MessageChatCircle,
  Phone,
  Send01,
} from "@untitledui/icons";
import { useEffect, useRef, useState } from "react";
import { submitFeedback } from "@/actions/feedback";
import { sendMessage, shareContact, withdrawContact } from "@/actions/requests";
import { Button } from "@/components/base/buttons/button";
import { TextArea } from "@/components/base/textarea/textarea";
import { FEEDBACK_TAGS } from "@/constants/requests";
import { usePollingRefresh } from "@/hooks/use-polling-refresh";
import { useServerAction } from "@/hooks/use-server-action";
import { cx } from "@/utils/cx";

type FeedbackTag = (typeof FEEDBACK_TAGS)[number];

import { formatTime, timeAgo } from "@/utils/date";

// ───────────────────────────── Contact consent ─────────────────────────────

export function ContactPanel({
  requestId,
  otherName,
  contact,
  iShared,
  canShare,
  canWithdraw,
}: {
  requestId: string;
  otherName: string;
  contact: {
    email: string;
    phone: string | null;
    whatsapp: string | null;
  } | null;
  iShared: boolean;
  canShare: boolean;
  canWithdraw: boolean;
}) {
  const share = useServerAction(shareContact);
  const withdraw = useServerAction(withdrawContact);
  return (
    <div className="flex flex-col gap-4">
      {contact ? (
        <ul className="flex flex-col gap-2 text-sm">
          <li className="inline-flex items-center gap-2 text-secondary">
            <Mail01 className="size-4 text-fg-quaternary" />
            <a href={`mailto:${contact.email}`} className="hover:underline">
              {contact.email}
            </a>
          </li>
          {contact.phone && (
            <li className="inline-flex items-center gap-2 text-secondary">
              <Phone className="size-4 text-fg-quaternary" /> {contact.phone}
            </li>
          )}
          {contact.whatsapp && (
            <li className="inline-flex items-center gap-2 text-secondary">
              <MessageChatCircle className="size-4 text-fg-quaternary" />{" "}
              WhatsApp: {contact.whatsapp}
            </li>
          )}
        </ul>
      ) : (
        <p className="inline-flex items-start gap-2 text-sm text-tertiary">
          <Lock01 className="mt-0.5 size-4 shrink-0" /> {otherName}'s contact
          details are private until they choose to share them with you.
        </p>
      )}
      <div className="border-t border-secondary pt-4">
        {iShared ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-success-primary">
              You shared your contact details with {otherName}.
            </span>
            {canWithdraw && (
              <Button
                color="link-gray"
                size="sm"
                isLoading={withdraw.isPending}
                onClick={() => withdraw.run(requestId)}
              >
                Stop sharing
              </Button>
            )}
          </div>
        ) : canShare ? (
          <Button
            color="secondary"
            size="sm"
            isLoading={share.isPending}
            onClick={() => share.run(requestId)}
          >
            Share my contact with {otherName}
          </Button>
        ) : (
          <p className="text-sm text-tertiary">
            You can share contact details once the request is accepted.
          </p>
        )}
      </div>
    </div>
  );
}

// ───────────────────────────── Chat ─────────────────────────────

export function ChatPanel({
  requestId,
  messages,
  canChat,
}: {
  requestId: string;
  messages: { id: string; body: string; createdAt: Date; mine: boolean }[];
  canChat: boolean;
}) {
  const [body, setBody] = useState("");
  const { run, isPending } = useServerAction(sendMessage, {
    onSuccess: () => setBody(""),
  });
  const endRef = useRef<HTMLDivElement>(null);
  usePollingRefresh(8000, canChat);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex max-h-96 flex-col gap-2 overflow-y-auto">
        {messages.length === 0 && (
          <p className="text-sm text-tertiary">
            No messages yet. Use chat to agree the details without sharing your
            number.
          </p>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={cx(
              "flex max-w-[80%] flex-col gap-0.5",
              m.mine ? "self-end items-end" : "self-start",
            )}
          >
            <p
              className={cx(
                "rounded-xl px-3 py-2 text-sm whitespace-pre-wrap",
                m.mine
                  ? "bg-brand-solid text-white"
                  : "bg-secondary text-secondary",
              )}
            >
              {m.body}
            </p>
            <span className="text-xs text-quaternary">
              {formatTime(m.createdAt)}
            </span>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      {canChat ? (
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (body.trim()) run({ requestId, body });
          }}
        >
          <TextArea
            aria-label="Message"
            rows={2}
            value={body}
            onChange={setBody}
            placeholder="Write a message…"
            className="flex-1"
          />
          <Button
            type="submit"
            iconLeading={Send01}
            isLoading={isPending}
            isDisabled={!body.trim()}
            aria-label="Send"
          />
        </form>
      ) : (
        <p className="text-sm text-tertiary">This conversation is closed.</p>
      )}
    </div>
  );
}

// ───────────────────────────── Feedback ─────────────────────────────

export function StarInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onClick={() => onChange(n)}
          className={cx(
            "text-display-xs leading-none transition",
            n <= value
              ? "text-warning-400"
              : "text-quaternary hover:text-warning-300",
          )}
        >
          ★
        </button>
      ))}
    </div>
  );
}

export function FeedbackForm({
  requestId,
  otherName,
}: {
  requestId: string;
  otherName: string;
}) {
  const [rating, setRating] = useState(0);
  const [tags, setTags] = useState<FeedbackTag[]>([]);
  const [comment, setComment] = useState("");
  const { run, isPending } = useServerAction(submitFeedback);
  const toggle = (t: FeedbackTag) =>
    setTags((cur) =>
      cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t],
    );

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-tertiary">
        How was your session with {otherName}? Your feedback stays hidden until
        they've left theirs too (or 7 days pass).
      </p>
      <StarInput value={rating} onChange={setRating} />
      <div className="flex flex-wrap gap-2">
        {FEEDBACK_TAGS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tags.includes(t)}
            onClick={() => toggle(t)}
            className={cx(
              "rounded-full px-3 py-1 text-sm font-medium ring-1 ring-inset transition",
              tags.includes(t)
                ? "bg-brand-secondary text-brand-secondary ring-brand"
                : "text-secondary ring-primary hover:bg-primary_hover",
            )}
          >
            {t}
          </button>
        ))}
      </div>
      <TextArea
        label="Comment (optional)"
        rows={3}
        value={comment}
        onChange={setComment}
      />
      <div className="flex justify-end">
        <Button
          isLoading={isPending}
          isDisabled={rating === 0}
          onClick={() => run({ requestId, rating, comment, tags })}
        >
          Submit feedback
        </Button>
      </div>
    </div>
  );
}

export function FeedbackView({
  title,
  f,
}: {
  title: string;
  f: {
    rating: number;
    comment: string | null;
    tags: string[];
    createdAt: Date;
  };
}) {
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-secondary p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-secondary">{title}</span>
        <span className="text-xs text-tertiary">{timeAgo(f.createdAt)}</span>
      </div>
      <span className="text-warning-400">
        {"★".repeat(f.rating)}
        <span className="text-quaternary">{"★".repeat(5 - f.rating)}</span>
      </span>
      {f.tags.length > 0 && (
        <p className="text-sm text-tertiary">{f.tags.join(" · ")}</p>
      )}
      {f.comment && <p className="text-sm text-secondary">{f.comment}</p>}
    </div>
  );
}
