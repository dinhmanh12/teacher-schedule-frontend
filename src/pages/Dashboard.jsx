import { useEffect, useRef } from "react";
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
  // Hôm nay rảnh thì xem trước hai ngày dạy kế tiếp, có dạy thì một ngày.
  const coming = lessons.filter((x) => x.lessonDate > now);
  const comingDays = [...new Set(coming.map((x) => x.lessonDate))].slice(
    0,
    todays.length ? 1 : 2,
  );
  const marked = todays.filter((x) => x.status !== "pending").length;

  const fees = students.map((student) => ({
    student,
    ...feesOf(student, month),
  }));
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

  const upcoming = todays.find((x) => x.time.slice(8) > clock());
  const started = upcoming && upcoming.time <= clock();

  return (
    <>
      <header className="hero">
        <div>
          <p>
            {dayName(now)}, {fullDate(now)}
          </p>
          <h1>
            {todays.length
              ? `Hôm nay có ${todays.length} buổi học`
              : "Hôm nay không có buổi học"}
          </h1>
          {!todays.length && coming[0] && (
            <p>
              Buổi tiếp theo: {coming[0].studentName}, {coming[0].subject},{" "}
              {dayName(coming[0].lessonDate).toLowerCase()}{" "}
              {shortDate(coming[0].lessonDate)} lúc {coming[0].time.slice(0, 5)}
              .
            </p>
          )}
          {todays.length > 0 && (
            <p>
              Đã điểm danh {marked}.
              {upcoming &&
                ` ${started ? "Đang diễn ra" : `Buổi tiếp theo lúc ${upcoming.time.slice(0, 5)}`}: ${upcoming.subject}, ${upcoming.studentName}.`}
            </p>
          )}
        </div>
        <button className="btn" onClick={() => onAdd({})}>
          <CalendarPlus size={17} />
          Thêm lịch học
        </button>
        {todays.length > 0 && (
          <DayTrack lessons={todays} onOpen={onOpenLesson} />
        )}
      </header>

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
        <div className="dash-main">
          {todays.length > 0 && (
            <section className="panel">
              <div className="panel-head">
                <h2>Lịch hôm nay</h2>
                <a href="#/schedule">Xem cả tuần</a>
              </div>
              <Agenda lessons={todays} onOpen={onOpenLesson} marks />
            </section>
          )}
          {!state.loading &&
            comingDays.map((date) => (
              <section className="panel" key={date}>
                <div className="panel-head">
                  <h2>
                    {date === addDays(now, 1) ? "Ngày mai" : dayName(date)},{" "}
                    {shortDate(date)}
                  </h2>
                  <span>
                    {coming.filter((x) => x.lessonDate === date).length} buổi
                  </span>
                </div>
                <Agenda
                  lessons={coming.filter((x) => x.lessonDate === date)}
                  onOpen={onOpenLesson}
                />
              </section>
            ))}
          {!state.loading && !todays.length && !coming.length && (
            <section className="panel">
              <Empty title="Hai tuần tới chưa có buổi học nào" />
            </section>
          )}
        </div>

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

function Agenda({ lessons, onOpen, marks }) {
  return (
    <ul className="agenda">
      {lessons.map((x) => (
        <li key={x.id} className={subjectTone(x.subject)}>
          <button
            id={`lesson-${x.id}`}
            className="agenda-main"
            onClick={() => onOpen(x)}
          >
            <time>{x.time}</time>
            <b>{x.studentName}</b>
            <span>
              {x.subject}
              {x.className && ` · Lớp ${x.className}`}
              {x.room && ` · ${x.room}`}
            </span>
          </button>
          {marks && <MarkButtons lesson={x} />}
        </li>
      ))}
    </ul>
  );
}

const clock = () => new Date().toTimeString().slice(0, 5);
const minutes = (value) =>
  Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

/* Dòng thời gian trong ngày: vị trí và độ dài khối đúng theo giờ học */
function DayTrack({ lessons, onOpen }) {
  const groups = [];
  for (const x of lessons) {
    const same = groups.find(
      (g) => g.time === x.time && g.subject === x.subject,
    );
    if (same) same.items.push(x);
    else groups.push({ time: x.time, subject: x.subject, items: [x] });
  }
  const lanes = [];
  for (const g of groups) {
    g.start = minutes(g.time);
    g.end = minutes(g.time.slice(8));
    g.lane = lanes.findIndex((end) => end <= g.start);
    if (g.lane < 0) g.lane = lanes.length;
    lanes[g.lane] = g.end;
  }
  // Hiện ít nhất 8 giờ, để ngày chỉ có một ca vẫn thấy được giờ trống.
  const first = Math.floor(Math.min(...groups.map((g) => g.start)) / 60);
  const last = Math.ceil(Math.max(...groups.map((g) => g.end)) / 60);
  const from = Math.min(first, Math.max(7, last - 8));
  const to = Math.max(last, from + 8);
  const at = (value) => `${((value - from * 60) / ((to - from) * 60)) * 100}%`;
  const now = minutes(clock());

  // Trên điện thoại chỉ thấy vài giờ một lúc: mở ra ngay chỗ hiện tại.
  const box = useRef(null);
  useEffect(() => {
    const share = (now - from * 60) / ((to - from) * 60);
    box.current.scrollLeft =
      share * box.current.scrollWidth - box.current.clientWidth / 5;
  }, []);

  // Một học sinh thì mở buổi học; học nhóm thì đưa đến danh sách bên dưới.
  const select = (items) => {
    if (items.length === 1) return onOpen(items[0]);
    const row = document.getElementById(`lesson-${items[0].id}`);
    row.scrollIntoView({ block: "center" });
    row.focus({ focusVisible: true });
  };

  return (
    <div className="track-scroll" ref={box}>
      <div
        className="track"
        style={{ "--lanes": lanes.length, "--hours": to - from }}
      >
        {Array.from({ length: to - from }, (_, i) => (
          <span
            className="track-hour"
            key={i}
            style={{ left: at((from + i) * 60) }}
          >
            {from + i}:00
          </span>
        ))}
        {groups.map((g) => (
          <button
            key={g.time + g.subject}
            className={`track-item ${subjectTone(g.subject)}`}
            style={{
              left: at(g.start),
              width: `calc(${at(from * 60 + g.end - g.start)} - 4px)`,
              top: `calc(26px + ${g.lane} * 66px)`,
            }}
            onClick={() => select(g.items)}
          >
            <b>{g.subject}</b>
            <span>
              {g.items.map((x) => x.studentName.split(" ").pop()).join(", ")}
            </span>
          </button>
        ))}
        {now > from * 60 && now < to * 60 && (
          <i className="track-now" style={{ left: at(now) }} />
        )}
      </div>
    </div>
  );
}
