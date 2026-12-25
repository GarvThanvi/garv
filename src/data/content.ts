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
  youtube: "https://www.youtube.com/@GarvThanvi2512",
};

export type Job = {
  company: string;
  role: string;
  dates: string;
  points: string[]; // what was built, with what, and what it changed. **Stars** highlight the feature.
  link?: { label: string; href: string }; // makes this highlighted name a link
  stack: string;
};

export const jobs: Job[] = [
  {
    company: "Qrata",
    role: "Software Developer, Mumbai",
    dates: "Jan 2026 – Present",
    points: [
      "Built a **Slack hiring agent** where an LLM turns messages into platform actions for pipelines, shortlists and feedback, with BullMQ queues for events and Redis for caching.",
      "Built an **AI voice interviewer** with Vapi and LLMs that adapts its follow-up questions and writes structured evaluations. It has screened 200+ candidates and cut client rounds per hire from 4 to 3 on average.",
      "Built a **scheduling agent** that matches availability, sends invites and handles reschedules, cutting recruiter setup time per interview by ~80%.",
      "Automated **reference and document checks** with an agent that contacts referees, collects documents and flags gaps, replacing a manual process.",
      "Built **real-time client chat** with Socket.IO and MongoDB, replacing scattered WhatsApp threads.",
      "Built a **talent dashboard** that automates 30, 60 and 90-day surveys and summarises feedback with an LLM, improving 90-day retention by ~15%.",
      "Built a **client workspace** with updates, approvals and action items on one page, cutting follow-up messages by ~35%.",
      "Developed **recruitment REST APIs**, documented with Swagger/OpenAPI.",
    ],
    stack: "Express · MongoDB · React · Redis · BullMQ · Socket.IO · LLMs",
  },
  {
    company: "Surefy.ai",
    role: "Node.js Developer, Remote",
    dates: "Aug – Dec 2025",
    points: [
      "Built **TypeScript APIs** for lead management and core backend features.",
      "Built **WhatsApp campaign automation** that reads contacts from a CSV and sends bulk messages through the Exotel API.",
    ],
    stack: "Node.js · TypeScript",
  },
  {
    company: "Lexcrest Legal‑Tech",
    role: "Backend Developer, Mumbai",
    dates: "Dec 2024 – May 2025",
    points: [
      "Built a **community feature** where 100+ lawyers discuss legal frameworks and acts.",
      "Built the whole backend for **iLegalLearn**, a learning platform for law students, covering case law, study material, authentication and Razorpay payments.",
    ],
    stack: "React · Express · PostgreSQL",
    link: { label: "iLegalLearn", href: "https://ilegallearn.com" },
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

// Each one needs an icon of the same name in icons.ts
export const skills = [
  { area: "Backend", items: ["Node.js", "Express", "TypeScript", "REST APIs"] },
  { area: "Real-time, queues", items: ["Socket.IO", "BullMQ", "Redis"] },
  { area: "Data", items: ["PostgreSQL", "Prisma", "MongoDB", "Mongoose"] },
  { area: "Frontend", items: ["React", "JavaScript", "Tailwind CSS", "HTML", "CSS"] },
  { area: "Foundations", items: ["C++", "DSA", "Git"] },
];

/** What the knight in the banner says: when he's tapped, and when his fire is put out. Keep each under about 55 letters, so it fits on a phone. */
export const knight = {
  thoughts: [
    "The armour was never the heavy part.",
    "I swore to see the war won. No one said which.",
    "I prayed for strength. I was given a longer road.",
    "Most of courage is not leaving.",
    "I have outlived three kings and all their plans.",
  ],
  /** After two quick taps on the banner. A third one opens the forest. */
  leaving: "Once more, and we walk.",
  dark: [
    "I held a bridge nine days. I could not hold one fire.",
    "First the horse. Then the castle. Now the fire.",
    "Leave it. I have been cold since the siege.",
  ],
};
