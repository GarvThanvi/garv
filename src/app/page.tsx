import { Campfire } from "@/components/Campfire";
import Image from "next/image";
import { Fragment } from "react";
import { CopyEmail } from "@/components/CopyEmail";
import { Dock } from "@/components/Dock";
import { Embers } from "@/components/Embers";
import { GitHubGraph } from "@/components/GitHubGraph";
import { Reveal } from "@/components/Reveal";
import { rise } from "@/components/rise";
import { gmailTo } from "@/components/gmail";
import { Wordmark } from "@/components/Wordmark";
import { earlier, education, profile, projects, qrata, skills, summary } from "@/data/content";

export default function Home() {
  return (
    <>
      <Embers />
      <Reveal />
      <main>
        <header className="intro">
          <Campfire />
          <h1>
            {profile.name.split(" ").map((word, i) => <Fragment key={word}><span {...rise(i)}>{word}</span> </Fragment>)}
          </h1>
          <p className="who" {...rise(1)}>Software Developer at Qrata, Mumbai</p>
          {summary.map((text, i) => <p key={text} {...rise(2 + i)}>{text}</p>)}
          <p className="reach" {...rise(4)}>
            <a href={gmailTo(profile.email)} target="_blank" rel="noreferrer">{profile.email}</a>
            <CopyEmail email={profile.email} />
            <a className="resume" href={profile.resume} target="_blank">Resume</a>
          </p>
        </header>

        <GitHubGraph />

        <section aria-labelledby="work">
          <div data-reveal="">
            <h2 id="work" {...rise(0)}>Work</h2>
            <div className="job" {...rise(1)}>
              <h3>Qrata</h3>
              <p className="when">Jan 2026 – Present</p>
              <p className="role">Software Developer</p>
            </div>
            <div className="rows">
              {qrata.map((w, i) => (
                <details key={w.title} {...rise(2 + i)}>
                  <summary>
                    <span className="name">{w.title}</span>
                    {w.result && (
                      <span className="result">
                        {w.result.from && (
                          <>{w.result.from} <span aria-hidden="true">→</span><span className="sr-only">to</span> </>
                        )}
                        <strong>{w.result.to}</strong> {w.result.label}
                      </span>
                    )}
                  </summary>
                  <p>{w.body}</p>
                  {w.stack && <p className="stack">{w.stack}</p>}
                </details>
              ))}
            </div>
          </div>
          {earlier.map((job) => (
            <div className="job" key={job.company} data-reveal="">
              <h3 {...rise(0)}>{job.company}</h3>
              <p className="when" {...rise(0)}>{job.dates}</p>
              <p className="role" {...rise(1)}>{job.role}</p>
              {job.points.map((point, i) => <p className="point" key={point} {...rise(2 + i)}>{point}</p>)}
              {job.link && (
                <p className="links" {...rise(4)}><a href={job.link.href} target="_blank" rel="noreferrer">{job.link.label}</a></p>
              )}
            </div>
          ))}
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
                  <Image src={p.image} alt={p.alt} sizes="(min-width: 3800px) 1040px, (min-width: 3000px) 780px, (min-width: 1260px) min(520px, 50vw - 344px), 400px" />
                </div>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="skills" data-reveal="">
          <h2 id="skills" {...rise(0)}>Skills</h2>
          <dl>
            {skills.map((s, i) => (
              <div key={s.area} {...rise(1 + i)}><dt>{s.area}</dt><dd>{s.items}</dd></div>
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
