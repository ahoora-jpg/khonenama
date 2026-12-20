import { boothProjectCheck, homeProjectChecks } from "@/lib/home-project-checks";

export default function HomeProjectCheck({ route }: { route: string }) {
  const match = route === boothProjectCheck.href ? boothProjectCheck : homeProjectChecks.find((item) => item.href === route);
  if (!match) return null;
  const id = "project-check-" + match.id;
  return (
    <section className="glass-panel" id={id} aria-labelledby={id + "-title"} style={{ padding: 24, marginBlock: 24 }}>
      <span className="section-kicker">{match.topic} · یک بررسی عملی</span>
      <h2 id={id + "-title"}>{match.question}</h2>
      <p>{match.action}</p>
      {match.nextHref && match.nextLabel && <p><a href={match.nextHref}>{match.nextLabel}</a></p>}
    </section>
  );
}
