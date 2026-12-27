import { CalendarPlus, UserPlus } from "lucide-react";
import { Empty, LoadState, MarkButtons, PageHead } from "../components/ui.jsx";
import {
  addDays,
  currentMonth,
  dayName,
  fullDate,
  money,
  monthLabel,
  shortDate,
  subjectTone,
  sum,
  today,
} from "../lib/format.js";
import { useLessons, useStore } from "../store.jsx";

export default function Dashboard({ onAdd, onOpenLesson }) {
  const { students, settings, feesOf } = useStore();
  const now = today();
  const month = currentMonth();
  const { lessons, ...state } = useLessons(addDays(now, -31), addDays(now, 14));

  const todays = lessons.filter((x) => x.lessonDate === now);
  const overdue = lessons
    .filter((x) => x.lessonDate < now && x.status === "pending")
    .reverse();
  const next = lessons.find((x) => x.lessonDate > now);
  const marked = todays.filter((x) => x.status !== "pending").length;

  const fees = students.map((student) => ({ student, ...feesOf(student, month) }));
  const total = sum(fees, (x) => x.total);
  const paid = sum(fees, (x) => x.paid);
  const owing = fees
    .filter((x) => x.remaining > 0)
    .sort((a, b) => b.remaining - a.remaining);

  if (!students.length) {
    return (
      <>
        <PageHead
          title={`Chào ${settings.teacherName || "bạn"}`}
          desc="Bắt đầu bằng việc thêm học sinh, rồi xếp lịch học."
        />
        <section className="panel">
          <Empty title="Chưa có học sinh nào">
            <p>
              Thêm học sinh với mức phí mỗi buổi. Sau đó tạo lịch, điểm danh, và
              học phí sẽ tự tính.
            </p>
            <a className="btn btn-primary" href="#/students">
              <UserPlus size={17} />
              Thêm học sinh đầu tiên
            </a>
          </Empty>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHead
        title={`${dayName(now)}, ${fullDate(now)}`}
        desc={
          todays.length
            ? `Hôm nay có ${todays.length} buổi học, đã điểm danh ${marked}.`
            : "Hôm nay không có buổi học nào."
        }
      >
        <button className="btn btn-primary" onClick={() => onAdd({})}>
          <CalendarPlus size={17} />
          Thêm lịch học
        </button>
      </PageHead>

      <LoadState {...state} />

      <dl className="figures">
        <div>
          <dt>Học sinh đang học</dt>
          <dd>{students.filter((x) => x.active).length}</dd>
        </div>
        <div>
          <dt>Buổi đã dạy tháng {monthLabel(month)}</dt>
          <dd>{sum(fees, (x) => x.lessons.length)}</dd>
        </div>
        <div>
          <dt>Học phí tháng này</dt>
          <dd>{money(total)}</dd>
        </div>
        <div>
          <dt>Đã thu</dt>
          <dd>{money(paid)}</dd>
        </div>
      </dl>

      <div className="dash">
        <section className="panel">
          <div className="panel-head">
            <h2>Lịch hôm nay</h2>
            <a href="#/schedule">Xem cả tuần</a>
          </div>
          {todays.length ? (
            <ul className="agenda">
              {todays.map((x) => (
                <li key={x.id} className={subjectTone(x.subject)}>
                  <button className="agenda-main" onClick={() => onOpenLesson(x)}>
                    <time>{x.time}</time>
                    <b>{x.studentName}</b>
                    <span>
                      {x.subject}
                      {x.className && ` · Lớp ${x.className}`}
                      {x.room && ` · ${x.room}`}
                    </span>
                  </button>
                  <MarkButtons lesson={x} />
                </li>
              ))}
            </ul>
          ) : (
            !state.loading && (
              <Empty title="Hôm nay trống lịch">
                {next && (
                  <p>
                    Buổi tiếp theo: {next.studentName}, {next.subject},{" "}
                    {dayName(next.lessonDate).toLowerCase()}{" "}
                    {shortDate(next.lessonDate)} lúc {next.time.slice(0, 5)}.
                  </p>
                )}
              </Empty>
            )
          )}
        </section>

        <div className="dash-side">
          <section className="panel">
            <div className="panel-head">
              <h2>Chờ điểm danh</h2>
              {overdue.length > 0 && (
                <a href="#/attendance">Tất cả {overdue.length} buổi</a>
              )}
            </div>
            {overdue.length ? (
              <ul className="rows">
                {overdue.slice(0, 4).map((x) => (
                  <li key={x.id} className="row-stack">
                    <div>
                      <b>{x.studentName}</b>
                      <span>
                        {dayName(x.lessonDate)} {shortDate(x.lessonDate)},{" "}
                        {x.subject}
                      </span>
                    </div>
                    <MarkButtons lesson={x} />
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="Đã điểm danh hết các buổi trong tháng qua" />
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Còn thiếu học phí tháng này</h2>
              <a href="#/fees">Mở Học phí</a>
            </div>
            {owing.length ? (
              <ul className="rows">
                {owing.slice(0, 5).map((x) => (
                  <li key={x.student.id}>
                    <div>
                      <b>{x.student.name}</b>
                      <span>{x.lessons.length} buổi đã học</span>
                    </div>
                    <strong className="debt">{money(x.remaining)}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="Không có học sinh nào còn thiếu" />
            )}
          </section>
        </div>
      </div>
    </>
  );
}
