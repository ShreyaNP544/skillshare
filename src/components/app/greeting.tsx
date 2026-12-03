"use client";

import { useEffect, useState } from "react";

const part = (h: number) => (h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening");

/** Uses the viewer's local clock, not the server's. */
export function Greeting({ name }: { name: string }) {
  const [text, setText] = useState(`Welcome back, ${name}`);
  const [date, setDate] = useState("");
  useEffect(() => {
    const now = new Date();
    setText(`${part(now.getHours())}, ${name}`);
    setDate(now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }));
  }, [name]);
  return (
    <div className="flex flex-col gap-1.5">
      <p className="h-5 text-sm font-medium text-tertiary">{date}</p>
      <h1 className="text-display-xs font-semibold tracking-tight text-primary md:text-display-sm">{text}</h1>
    </div>
  );
}
