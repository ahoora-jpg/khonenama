import { homeProjectAnswers } from "@/lib/home-project-answers";
import { boothProjectCheck, homeProjectChecks } from "@/lib/home-project-checks";

export default function HomeProjectCheck({ route }: { route: string }) {
  const match = route === boothProjectCheck.href ? boothProjectCheck : homeProjectChecks.find((item) => item.href === route);
  if (!match) return null;
  const id = "project-check-" + match.id;
  const answers = homeProjectAnswers[match.id] ?? [];
  return (
    <section className="glass-panel" id={id} aria-labelledby={id + "-title"} style={{ padding: 24, marginBlock: 24 }}>
      <span className="section-kicker">{match.topic}</span>
      <h2 id={id + "-title"}>پرسش‌های عملی پیش از انتخاب یا سفارش</h2>
      <h3>{match.question}</h3>
      <p>{match.action}</p>
      {answers.map((answer) => (
        <div key={answer.id}>
          <h3 id={id + "-" + answer.id}>{answer.question}</h3>
          <p>{answer.answer} <a href={answer.source} aria-label={"منبع یا راهنمای مرتبط: " + answer.question}>منبع یا راهنمای مرتبط</a></p>
        </div>
      ))}
      {match.nextHref && match.nextLabel && <p><a href={match.nextHref}>{match.nextLabel}</a></p>}
    </section>
  );
}
