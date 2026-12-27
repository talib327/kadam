"use client";

import { useEffect, useState } from "react";
import { Clock3, UsersRound, MapPin, Plus, Hourglass } from "lucide-react";
import { formatTimeDisplay } from "@/lib/community/invitations";
import { messages } from "@/messages";
import { rooted } from "@/messages/rooted";
import type { Lang } from "@/lib/types";
import { GroupArt } from "../design/art";
import { Sheet } from "../Movement";
import styles from "./GroupsHome.module.css";
import { Icon } from "../Icon";

const activities = ["walk", "yoga", "badminton"] as const;
type Group = { name: string; area: string; schedule: string; activity: (typeof activities)[number] };
type LocalGroups = { requests: string[]; created: Group[] };
const key = "kadam.groups.v1";

export function Groups({ lang, area }: { lang: Lang; area: string }) {
  const t = messages[lang],
    r = rooted[lang];
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<LocalGroups>({ requests: [], created: [] });
  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) setData(JSON.parse(saved));
    } catch {}
  }, []);
  function save(next: LocalGroups) {
    setData(next);
    localStorage.setItem(key, JSON.stringify(next));
  }
  const days = [
    [0, 2, 4],
    [1, 3],
    [5, 6],
  ];
  return (
    <section className={styles.nearby}>
      <div className={styles.between}>
        <h2>{r.nearby}</h2>
        <button className={styles.textAction} disabled={!area.trim()} onClick={() => setOpen(true)}>
          <Plus size={21} aria-hidden />
          {r.create}
        </button>
      </div>
      <p className={styles.hint}>{r.privacy}</p>
      <div className={styles.groupList}>
        {area.trim() &&
          activities.map((a, i) => {
            const id = area + "-" + a;
            const pending = data.requests.includes(id);
            return (
              <article key={a}>
                <div className={styles.art}><GroupArt/></div>
                <div className={styles.between}>
                  <h3>{t.activity[a]}</h3>
                  <span className={styles.meta}>
                    <UsersRound aria-hidden size={21} />
                    {[12, 8, 6][i]} {r.people}
                  </span>
                </div>
                <p className={styles.meta}>
                  <Clock3 aria-hidden size={20} />
                  {days[i].map((d) => t.weekdays[d]).join(" · ")}
                  <span>{formatTimeDisplay(["06:30", "07:00", "17:00"][i], lang)}</span>
                </p>
                <div className={styles.requestRow}>
                  {pending && (
                    <span role="status" className={styles.meta}>
                      <Hourglass size={20} aria-hidden /> {r.pending}
                    </span>
                  )}
                  <button
                    type="button"
                    className={pending ? styles.cancel : styles.request}
                    aria-description={t.activity[a]}
                    onClick={() =>
                      save({
                        ...data,
                        requests: pending ? data.requests.filter((x) => x !== id) : [...data.requests, id],
                      })
                    }
                  >
                    {pending ? r.cancel : r.request}
                  </button>
                </div>
              </article>
            );
          })}
        {data.created.map((g, i) => (
          <article key={i} className={styles.created}>
            <div className={styles.art}><GroupArt/></div>
            <h3>{g.name}</h3>
            <p><Icon name={g.activity} size={21} /> {t.activity[g.activity]}</p>
            <p>
              <MapPin />
              {g.area}
            </p>
            <p>
              <Clock3 />
              {g.schedule}
            </p>
            <strong>{r.review}</strong>
          </article>
        ))}
      </div>
      {open && (
        <Sheet closeLabel={r.cancel} title={r.create} close={() => setOpen(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              const value = (k: string) => String(fields.get(k)).trim();
              const group = {
                name: value("name"),
                area: value("area"),
                schedule: value("schedule"),
                activity: value("activity") as Group["activity"],
              };
              save({ ...data, created: [...data.created, group] });
              setOpen(false);
            }}
          >
            <p>{r.privacy}</p>
            <label>
              {r.groupName}
              <input name="name" required maxLength={40} pattern=".*\S.*" />
            </label>
            <label>
              {r.choose}
              <select name="activity">
                {activities.map((a) => (
                  <option key={a} value={a}>
                    {t.activity[a]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {r.area}
              <input name="area" readOnly value={area} />
            </label>
            <label>
              {r.schedule}
              <input name="schedule" required maxLength={60} pattern=".*\S.*" />
            </label>
            <button className="primary">{t.save}</button>
          </form>
        </Sheet>
      )}
    </section>
  );
}
