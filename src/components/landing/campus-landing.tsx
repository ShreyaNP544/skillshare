"use client";

import { useRouter } from "next/navigation";
import { LogoMark } from "@/components/app/logo";
import { ROUTES } from "@/constants/routes";
import { toast } from "@/stores/toast-store";
import CairnAgentsLanding from "./cairn-agents-landing";

const photo = (id: string, w: number) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&q=72&w=${w}`;
const avatar = (name: string) => `https://www.untitledui.com/images/avatars/${name}?fm=webp&q=80`;

/** CampusBridge's landing page: the template's art direction, our product, our copy. */
export function CampusLanding() {
  const router = useRouter();
  return (
    <CairnAgentsLanding
      brand="CampusBridge"
      logo={<LogoMark className="size-[22px]" />}
      palette={{
        bg: "#f9f9fb",
        night: "#0d0a17",
        accent: "#f79009",
        agent: "#7f56d9",
        ridges: ["#d9d6fe", "#f4ebff", "#bdb4fe", "#9b8afb", "#7a5af8", "#4a1fb8"],
      }}
      nav={[
        { label: "See it work", href: "#demo" },
        { label: "How it works", href: "#product" },
        { label: "Students", href: "#customers" },
        { label: "About", href: "#company" },
      ]}
      login={{ label: "Log in", href: ROUTES.login }}
      action={{ label: "Get started", href: ROUTES.signup }}
      announcement={{ label: "New: perfect skill-swap matching", href: "#product" }}
      title={"Teach what you know.\nLearn what you don't."}
      subtitle="CampusBridge connects students who can teach with students who want to learn. Find a mentor on your own campus, book a real time slot, and swap skills one-on-one."
      primaryAction={{ label: "Get started, it's free", href: ROUTES.signup }}
      liveCalls={214}
      images={{
        hero: photo("1562774053-701939374585", 2400),
        canvas: photo("1543269865-cbf427effbad", 2000),
        call: photo("1481627834876-b7833e8f5570", 2200),
        cta: photo("1541339907198-e08756dedf3f", 2400),
      }}
      scenarios={[
        {
          label: "Exam week",
          alert: "Calculus midterm on Friday and limits still aren't clicking.",
          reply: "Kabir teaches Calculus at Expert level and has a slot Thursday at 6 PM in the library. Want me to send the request?",
          replyLink: { label: "See how matching works", href: "#product" },
          voice: "A senior who's actually free on Thursday?",
        },
        {
          label: "Skill swap",
          alert: "I can teach Figma, but I really want to learn React.",
          reply: "Aarav teaches React and wants to learn UI design. That's a perfect swap: a 97% match.",
          replyLink: { label: "How swaps work", href: "#product" },
          voice: "Wait, we just teach each other?",
        },
        {
          label: "Project crunch",
          alert: "Our hackathon team needs a designer before Saturday.",
          reply: "Three students with UI Design are free this weekend. I've drafted a post for your project so they can ask to join.",
          replyLink: { label: "Hear a session", href: "#demo" },
          voice: "That was faster than our group chat.",
        },
      ]}
      logosLabel="Students teaching each other across every department"
      logos={[
        { name: "Computer Science", style: "mono", color: "#344054" },
        { name: "Design", style: "script", color: "#c11574" },
        { name: "Mathematics", style: "serif", color: "#1d2939" },
        { name: "Business", style: "heavy", color: "#155eef" },
        { name: "music", style: "round", color: "#7a5af8" },
        { name: "Electronics", style: "badge", color: "#dc6803" },
      ]}
      canvas={{
        kicker: "How it works",
        heading: "Every campus already\nhas the best teachers.",
        title: "From profile to first session",
        text: "Four steps, about two minutes. Then the graph does the searching for you.",
        steps: [
          { title: "Publish your profile", panel: "create", text: "Say what you can teach and what you want to learn, with your level for each. Add a project or certificate if you like." },
          { title: "Set your rules", panel: "policies", text: "Your contact details stay private until you choose to share them. A slot can only ever be booked once." },
          { title: "Get matched", panel: "simulate", text: "A graph of who teaches and wants what finds people a level or two ahead of you, and the perfect swaps." },
          { title: "Go live", panel: "deploy", text: "Open a few time slots. Requests arrive, you accept, meet, mark it complete and rate each other." },
        ],
        policies: [
          { id: "contact", title: "Share contact only after I accept", text: "Phone and email stay hidden from profiles and search.", on: true },
          { id: "booking", title: "One booking per slot", text: "Other requests for that time are declined for you.", on: true },
          { id: "complete", title: "Both of us confirm completion", text: "Or it completes on its own after 48 hours.", on: true },
          { id: "swap", title: "Open to skill swaps", text: "Teach something back instead of just learning.", on: false },
        ],
        personas: ["Beginner", "Exam week", "Career switch", "Project team", "Just curious"],
        intents: ["React", "Calculus", "Public Speaking", "Figma", "Python", "Guitar", "SQL", "UI Design"],
        channels: [
          { id: "email", label: "Verified campus email", detail: "6-digit code, no passwords in email", icon: "mail", on: true },
          { id: "search", label: "Explore & search", detail: "Found by skill, level and time", icon: "globe", on: true },
          { id: "chat", label: "In-request chat", detail: "Agree details without a phone number", icon: "chat", on: true },
          { id: "whats", label: "WhatsApp on consent", detail: "Only after you choose to share", icon: "whats", on: false },
        ],
        samples: [
          { name: "react-portfolio.pdf", size: 412000 },
          { name: "calculus-ta-letter.pdf", size: 86000 },
          { name: "figma-case-study.png", size: 1240000 },
        ],
      }}
      call={{
        kicker: "Listen in",
        title: "Stuck at the start.\nConfident by the end.",
        text: "A real session shape: Sara wanted to learn async JavaScript and offered music production in return. Aarav already knew what she'd struggled with.",
        data: {
          agent: "Aarav Mehta",
          caller: "Sara Khan",
          topic: "JavaScript ⇄ Music Production · skill swap",
          memory: ["Matched as a perfect swap · 97%", "Sara: Beginner → Intermediate"],
          outcome: "Completed in 58 min · both rated 5★ · next session booked",
          lines: [
            { who: "caller", mood: -0.7, text: "I've watched three videos on promises and I still don't get why my metronome code runs in the wrong order." },
            { who: "agent", mood: -0.45, memory: "Her project: a web metronome", text: "That's the event loop. Your setTimeout callback waits in a queue until everything else finishes. Let's draw it." },
            { who: "caller", mood: -0.15, text: "So it doesn't run after one second, it runs after one second or later?" },
            { who: "agent", mood: 0.25, memory: "Shared screen · code sandbox", text: "Exactly. Now wrap the tick in a promise and await it. Run it and watch the order change." },
            { who: "caller", mood: 0.6, text: "Oh! It ticks in order now. That's the whole bug?" },
            { who: "agent", mood: 0.85, memory: "Swap: Sara teaches production next week", text: "That's the whole bug. Next week you teach me how you made that beat." },
          ],
        },
      }}
      stats={{
        kicker: "Built for campus",
        title: "Less searching. More learning.",
        items: [
          { value: 120, from: 900, clock: true, label: "To set up your profile", note: "Most students finish in under two minutes" },
          { value: 0, from: 12, label: "Double bookings", note: "One slot, one booking, enforced by the database" },
          { value: 97, suffix: "%", label: "Top perfect-swap match", note: "From the campus skill graph" },
          { value: 41, label: "Skills across six categories" },
        ],
      }}
      quotes={{
        kicker: "From students",
        items: [
          {
            quote: "I taught Aarav spacing and type, he taught me React hooks. We were both a level ahead of each other in exactly the right way.",
            name: "Diya Sharma",
            role: "Design, Year 2",
            company: "Swapped UI Design for React",
            avatar: avatar("lana-steiner"),
          },
          {
            quote: "Meera worked through every Python problem I'd been stuck on, and I helped her with calculus before the midterm. Neither of us paid a rupee.",
            name: "Kabir Rao",
            role: "Mathematics, Year 4",
            company: "Learned Python from Meera",
            avatar: avatar("orlando-diggs"),
          },
          {
            quote: "I never had to give out my number. We agreed everything in the request chat, and I only shared my contact once I was sure.",
            name: "Sara Khan",
            role: "First year",
            company: "Learned JavaScript from Aarav",
            avatar: avatar("sienna-hewitt"),
          },
        ],
      }}
      cta={{
        kicker: "Join your campus",
        title: "Your next teacher\nsits two rows away.",
        text: "Sign up with your campus email, pick a few skills, and see your first matches in under two minutes.",
        action: "Create my account",
        assurances: ["Verified campus email", "Contact shared only with consent", "Free for students"],
      }}
      footer={{
        tagline: "Skills, projects and peer mentorship for your campus.",
        columns: [
          { title: "Product", links: [{ label: "How it works", href: "#product" }, { label: "See a session", href: "#demo" }, { label: "Student stories", href: "#customers" }] },
          { title: "Students", links: [{ label: "Sign up", href: ROUTES.signup }, { label: "Log in", href: ROUTES.login }, { label: "Forgot password", href: ROUTES.forgotPassword }] },
          { title: "Trust", links: [{ label: "Privacy by default", href: "#product" }, { label: "No double booking", href: "#product" }, { label: "Report & block" }] },
        ],
        note: "Made by students, for students.",
      }}
      volumes={["Under 500", "500–2k", "2k–10k", "10k+"]}
      onSubscribe={(email) => router.push(`${ROUTES.signup}?email=${encodeURIComponent(email)}`)}
      onTalk={() => toast.success("Thanks! We'll be in touch about your campus.")}
    />
  );
}
