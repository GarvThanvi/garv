// Nearly everything the site says lives here. Edit this file to update the page.

import flowline from "@/assets/flowline.webp";
import noteflow from "@/assets/noteflow.webp";

export const profile = {
  name: "Garv Thanvi",
  email: "garvthanvi2512@gmail.com",
  resume: "/Garv_Thanvi_Resume.pdf",
  github: "https://github.com/GarvThanvi",
  linkedin: "https://www.linkedin.com/in/garv-thanvi-133bb2259/",
  leetcode: "https://leetcode.com/u/user9832AE",
};

export const summary = [
  "I build AI agents, backend systems and the dashboards around them. At Qrata, my work has cut client feedback time from about 2 days to under 6 hours, and client interview rounds per hire from 4 to 2.",
  "I can take a feature from database and API to a finished interface, mainly with Node.js, TypeScript and React.",
];

export type Work = {
  title: string;
  body: string;
  result?: { from?: string; to: string; label?: string };
  stack?: string;
};

export const qrata: Work[] = [
  {
    title: "Slack hiring agent",
    body: "An LLM agent that lets clients manage pipelines, shortlists and feedback from Slack. Events are processed through queues with retries.",
    result: { from: "~2 days", to: "under 6 hours" },
    stack: "LLM agent · BullMQ · Redis",
  },
  {
    title: "Voice interviews",
    body: "AI voice interviews with adaptive follow-up questions and structured evaluations. 500+ candidates screened.",
    result: { from: "4", to: "2", label: "client rounds" },
    stack: "Vapi · LLMs",
  },
  {
    title: "Interview scheduling",
    body: "Matches availability, sends invites and reminders, and handles reschedules. Time to first interview is under 48 hours.",
    result: { to: "~80%", label: "less setup time" },
  },
  {
    title: "Reference and document checks",
    body: "An agent that contacts referees, collects candidate documents and flags gaps.",
    result: { from: "~5 days", to: "~2 days" },
  },
  {
    title: "Client chat",
    body: "Real-time chat channels for client accounts, replacing WhatsApp threads.",
    result: { to: "~40%", label: "more weekly client usage" },
    stack: "Socket.IO · MongoDB",
  },
  {
    title: "Talent success dashboard",
    body: "Automated 30, 60 and 90-day surveys with LLM summaries that flag at-risk placements.",
    result: { to: "~15%", label: "better 90-day retention" },
  },
  {
    title: "Client workspace",
    body: "Pipeline updates, pending approvals and action items on one page.",
    result: { to: "~35%", label: "fewer follow-up messages" },
  },
];

export const earlier = [
  {
    company: "Surefy.ai",
    role: "Node.js Developer, Remote",
    dates: "Aug – Dec 2025",
    points: [
      "TypeScript APIs for lead management.",
      "WhatsApp campaign automation, with CSV contact uploads and bulk sending through Exotel.",
    ],
  },
  {
    company: "Lexcrest Legal-Tech",
    role: "Backend Developer, Mumbai",
    dates: "Dec 2024 – May 2025",
    points: [
      "Community platform for 100+ lawyers.",
      "Backend for iLegalLearn, covering case law, study material, authentication and Razorpay payments.",
    ],
    link: { label: "ilegallearn.com", href: "https://ilegallearn.com" },
  },
];

export const projects = [
  {
    id: "noteflow",
    name: "NoteFlow",
    body: "Notes app you run by voice. It transcribes a command, finds the right note and updates it, with undo.",
    image: noteflow,
    alt: "The NoteFlow landing page, headed “Talk. It’s noted.”",
    stack: "OpenAI · Express · PostgreSQL · React",
    live: "https://voice-note-taking.vercel.app",
    code: "https://github.com/GarvThanvi/voice-note-taking",
  },
  {
    id: "flowline",
    name: "Flowline",
    body: "Kanban board for teams. Everyone sees who is online and what they are editing, and cards update instantly.",
    image: flowline,
    alt: "The Flowline landing page, headed “Keep the work moving. Keep your team in sync.”",
    stack: "Socket.IO · Express · PostgreSQL · React",
    live: "https://kanban-board-websocket.vercel.app",
    code: "https://github.com/GarvThanvi/kanban-board-websocket",
  },
] as const;

export const education = {
  school: "KJ Somaiya Institute of Technology",
  degree: "B.E. Computer Engineering, CGPA 9.31",
  dates: "2022 – 2026",
};

export const skills = [
  { area: "Agents", items: "LLM agents, intent extraction, voice with Vapi and Whisper" },
  { area: "Backend", items: "Node.js, Express, TypeScript, REST APIs, Swagger/OpenAPI" },
  { area: "Real-time, queues", items: "Socket.IO, BullMQ, Redis" },
  { area: "Data", items: "PostgreSQL, Prisma, MongoDB, Mongoose" },
  { area: "Frontend", items: "React, JavaScript, Tailwind CSS, HTML, CSS" },
  { area: "Foundations", items: "C++, data structures and algorithms, Git" },
];
