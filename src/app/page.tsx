import { Campfire } from "@/components/Campfire";
import { getImageProps } from "next/image";
import { type CSSProperties, Fragment } from "react";
import { CopyEmail } from "@/components/CopyEmail";
import { Dock } from "@/components/Dock";
import { Embers } from "@/components/Embers";
import { GitHubGraph } from "@/components/GitHubGraph";
import { Reveal } from "@/components/Reveal";
import { rise } from "@/components/rise";
import { gmailTo } from "@/components/gmail";
import { Sky } from "@/components/Sky";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { Wordmark } from "@/components/Wordmark";
import { icons, logos } from "@/data/icons";
import { education, jobs, profile, projects, skills } from "@/data/content";

const social = [["GitHub", profile.github], ["LinkedIn", profile.linkedin], ["LeetCode", profile.leetcode], ["YouTube", profile.youtube]] as const;

export default function Home() {
  return (
    <>
      <Embers />
      <Sky />
      <Reveal />
      <main>
        <header className="intro">
          <Campfire />
          <div className="title">
            <h1>
              {profile.name.split(" ").map((word, i) => <Fragment key={word}><span {...rise(i)}>{word}</span> </Fragment>)}
            </h1>
            <ThemeSwitch />
          </div>
          <p {...rise(1)}>
            I&apos;m a software developer at Qrata in Mumbai, working on backend systems and AI agents. You can read more in <a href="#work">my experience</a>.
          </p>
          <p {...rise(2)}>
            I also like reading, and you can find me live streaming projects and reviewing books on <a href={profile.youtube} target="_blank" rel="noreferrer">YouTube</a>.
          </p>
          <div className="reach" {...rise(3)}>
            <a href={gmailTo(profile.email)} target="_blank" rel="noreferrer">{profile.email}</a>
            <CopyEmail email={profile.email} />
            <span className="social">
              {social.map(([name, href]) => (
                <a key={name} href={href} target="_blank" rel="noreferrer" aria-label={name} title={name}>
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d={logos[name]} /></svg>
                </a>
              ))}
            </span>
            <a className="resume" href={profile.resume} target="_blank">Resume</a>
          </div>
        </header>

        <GitHubGraph />

        <section aria-labelledby="work" data-reveal="">
          <h2 id="work" {...rise(0)}>Work</h2>
          <div className="rows">
            {jobs.map((job, i) => (
              <details key={job.company} open={i === 0} {...rise(1 + i)}>
                <summary>
                  <h3>{job.company}</h3>
                  <span className="when">{job.dates}</span>
                  <span className="role">{job.role}</span>
                </summary>
                <ul>
                  {job.points.map((point) => (
                    <li key={point}>
                      {point.split("**").map((part, k) => {
                        if (k % 2 === 0) return part;
                        if (part === job.link?.label) return <a key={k} href={job.link.href} target="_blank" rel="noreferrer">{part}</a>;
                        return <strong key={k}>{part}</strong>;
                      })}
                    </li>
                  ))}
                </ul>
                <p className="stack">{job.stack}</p>
              </details>
            ))}
          </div>
        </section>

        <section aria-labelledby="projects" data-reveal="">
          <h2 id="projects" {...rise(0)}>Projects</h2>
          <div className="projects">
            {projects.map((p, i) => (
              <article className="job project" key={p.id} {...rise(1 + i)}>
                <h3>{p.name}</h3>
                <p className="links">
                  <a href={p.live} target="_blank" rel="noreferrer">Live<span className="sr-only"> {p.name}</span></a>
                  <a href={p.code} target="_blank" rel="noreferrer">Code<span className="sr-only"> for {p.name}</span></a>
                </p>
                <p className="point">{p.body}</p>
                <p className="stack">{p.stack}</p>
                <div className="shot">
                  {/* A plain image, so the page needs no script for it */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img {...getImageProps({ src: p.image, alt: p.alt, sizes: "(min-width: 3800px) 1040px, (min-width: 3000px) 780px, (min-width: 1260px) min(520px, 50vw - 344px), 400px" }).props} alt={p.alt} />
                </div>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="skills" data-reveal="">
          <h2 id="skills" {...rise(0)}>Skills</h2>
          <dl>
            {skills.map((s, i) => (
              <div key={s.area} {...rise(1 + i)}>
                <dt>{s.area}</dt>
                {s.items.map((name) => (
                  <dd key={name} style={{ "--brand": icons[name]?.color } as CSSProperties}>
                    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d={icons[name]?.path} /></svg>
                    {name}
                  </dd>
                ))}
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="education" data-reveal="">
          <h2 id="education" {...rise(0)}>Education</h2>
          <div className="job" {...rise(1)}>
            <h3>{education.school}</h3>
            <p className="when">{education.dates}</p>
            <p className="role">{education.degree}</p>
          </div>
        </section>
      </main>
      <Dock />
      <footer data-reveal="">
        <Wordmark text="garv" />
        <nav aria-label="Links">
          <a {...rise(1)} href={profile.github} target="_blank" rel="noreferrer">GitHub</a>
          <a {...rise(2)} href={profile.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
          <a {...rise(3)} href={profile.leetcode} target="_blank" rel="noreferrer">LeetCode</a>
          <a {...rise(4)} href={gmailTo(profile.email)} target="_blank" rel="noreferrer">Email</a>
        </nav>
      </footer>
    </>
  );
}
