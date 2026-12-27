import { useCallback, useEffect, useState } from "react";
import { Empty, Stepper } from "../components/ui.jsx";
import { DayStrip, StatusMark, WeekTable } from "../components/Week.jsx";
import { Logo } from "../components/Logo.jsx";
import { api } from "../lib/api.js";
import {
  addDays,
  dayName,
  fullDate,
  mondayOf,
  shortDate,
  subjectTone,
  today,
  weekOf,
} from "../lib/format.js";

export default function Public({ token }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [slow, setSlow] = useState(false);
  const [day, setDay] = useState(today());

  const load = useCallback(() => {
    setError(null);
    api(`/share/${encodeURIComponent(token)}`).then(setData).catch(setError);
  }, [token]);

  useEffect(load, [load]);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  if (!data) {
    return (
      <main className="center">
        <Logo />
        {error ? (
          <>
            <h1>Không mở được lịch học</h1>
            <p>
              {error.message}
              {error.status === 404 && " Hãy hỏi giáo viên để nhận link mới."}
            </p>
            {error.status !== 404 && (
              <button className="btn btn-primary" onClick={load}>
                Thử lại
              </button>
            )}
          </>
        ) : (
          <p role="status">
            Đang tải lịch học...
            {slow && " Máy chủ đang khởi động, có thể mất khoảng một phút."}
          </p>
        )}
      </main>
    );
  }

  const monday = mondayOf(day);
  const dates = weekOf(monday);
  const lessons = data.lessons
    .filter((x) => x.lessonDate >= monday && x.lessonDate <= dates[6])
    .sort((a, b) => a.time.localeCompare(b.time));
  const now = `${today()} ${new Date().toTimeString().slice(0, 5)}`;
  const upcoming = data.lessons.find(
    (x) => `${x.lessonDate} ${x.time.slice(8)}` > now && x.status === "pending"
  );
  const ofDay = lessons.filter((x) => x.lessonDate === day);

  return (
    <main className="public">
      <header className="public-head">
        <p>
          Lịch học
          {data.student.className && ` lớp ${data.student.className}`}
          {data.teacherName && ` · Giáo viên ${data.teacherName}`}
        </p>
        <h1>{data.student.name}</h1>
        {upcoming && (
          <p className="public-next">
            Buổi tiếp theo: <b>{upcoming.subject}</b>,{" "}
            {dayName(upcoming.lessonDate).toLowerCase()}{" "}
            {shortDate(upcoming.lessonDate)} lúc {upcoming.time.slice(0, 5)}
          </p>
        )}
      </header>

      <div className="public-body">
        <div className="toolbar">
          <Stepper
            label={`${shortDate(monday)} đến ${fullDate(dates[6])}`}
            onPrev={() => setDay(addDays(day, -7))}
            onNext={() => setDay(addDays(day, 7))}
            onReset={() => setDay(today())}
            resetLabel="Tuần này"
          />
        </div>

        <div className="only-wide">
          {lessons.length ? (
            <WeekTable
              dates={dates}
              lessons={lessons}
              slots={[]}
              describe={(x) => ({ title: x.subject, detail: x.room })}
            />
          ) : (
            <section className="panel">
              <Empty title="Tuần này không có lịch học" />
            </section>
          )}
        </div>

        <div className="only-narrow">
          <DayStrip
            dates={dates}
            lessons={lessons}
            value={day}
            onChange={setDay}
          />
          <section className="panel">
            <div className="panel-head">
              <h2>
                {dayName(day)}, {fullDate(day)}
              </h2>
            </div>
            {ofDay.length ? (
              <ul className="agenda">
                {ofDay.map((x) => (
                  <li key={x.id} className={subjectTone(x.subject)}>
                    <div className="agenda-main">
                      <time>{x.time}</time>
                      <b>{x.subject}</b>
                      {x.room && <span>{x.room}</span>}
                    </div>
                    <StatusMark status={x.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="Ngày này không có lịch học" />
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
