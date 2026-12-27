import { useState } from "react";
import { CalendarPlus, CheckCheck, Pencil } from "lucide-react";
import {
  Empty,
  LoadState,
  MarkButtons,
  PageHead,
  Segmented,
  Stepper,
} from "../components/ui.jsx";
import {
  addDays,
  currentMonth,
  dayName,
  fullDate,
  money,
  monthRange,
  subjectTone,
  sum,
  today,
} from "../lib/format.js";
import { useLessons, useStore } from "../store.jsx";

export default function Attendance(props) {
  const [view, setView] = useState("day");

  return (
    <>
      <PageHead
        title="Điểm danh"
        desc="Bấm lại nút đang chọn để bỏ điểm danh."
      >
        <button className="btn btn-primary" onClick={() => props.onAdd({})}>
          <CalendarPlus size={17} />
          Thêm lịch học
        </button>
      </PageHead>
      <div className="toolbar">
        <Segmented
          label="Cách xem"
          value={view}
          onChange={setView}
          options={[
            ["day", "Theo ngày"],
            ["student", "Theo học sinh"],
            ["pending", "Còn sót"],
          ]}
        />
      </div>
      {view === "day" && <ByDay {...props} />}
      {view === "student" && <ByStudent {...props} />}
      {view === "pending" && <Pending {...props} />}
    </>
  );
}

function MarkAll({ lessons }) {
  const { mark } = useStore();
  const [busy, setBusy] = useState(false);
  const pending = lessons.filter((x) => x.status === "pending");

  if (pending.length < 2) return null;

  return (
    <button
      className="btn btn-small"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await mark(pending, "attended");
        setBusy(false);
      }}
    >
      <CheckCheck size={16} />
      {pending.length} buổi còn lại: Đã học
    </button>
  );
}

function LessonList({ lessons, showDate, onOpen }) {
  return (
    <ul className="agenda">
      {lessons.map((x) => (
        <li key={x.id} className={subjectTone(x.subject)}>
          <button className="agenda-main" onClick={() => onOpen(x)}>
            <time>
              {showDate
                ? `${dayName(x.lessonDate)}, ${fullDate(x.lessonDate)}`
                : x.time}
            </time>
            <b>{x.studentName}</b>
            <span>
              {showDate && `${x.time} · `}
              {x.subject}
              {x.className && ` · Lớp ${x.className}`}
            </span>
          </button>
          <MarkButtons lesson={x} />
        </li>
      ))}
    </ul>
  );
}

function ByDay({ onOpenLesson, onAdd }) {
  const [date, setDate] = useState(today());
  const { lessons, ...state } = useLessons(date, date);

  return (
    <>
      <div className="toolbar">
        <Stepper
          label={`${dayName(date)}, ${fullDate(date)}`}
          onPrev={() => setDate(addDays(date, -1))}
          onNext={() => setDate(addDays(date, 1))}
          onReset={() => setDate(today())}
          resetLabel="Hôm nay"
        />
        <input
          className="input"
          type="date"
          aria-label="Chọn ngày"
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
        />
      </div>
      <LoadState {...state} />
      <section className="panel">
        {lessons.length ? (
          <>
            <div className="panel-head">
              <h2>{lessons.length} buổi học</h2>
              <MarkAll lessons={lessons} />
            </div>
            <LessonList lessons={lessons} onOpen={onOpenLesson} />
          </>
        ) : (
          !state.loading && (
            <Empty title="Ngày này không có buổi học">
              <button className="btn" onClick={() => onAdd({ date })}>
                Thêm buổi học
              </button>
            </Empty>
          )
        )}
      </section>
    </>
  );
}

function Pending({ onOpenLesson }) {
  const now = today();
  const { lessons, ...state } = useLessons(addDays(now, -92), addDays(now, -1));
  const pending = lessons.filter((x) => x.status === "pending").reverse();

  return (
    <>
      <LoadState {...state} />
      <section className="panel">
        {pending.length ? (
          <>
            <div className="panel-head">
              <h2>{pending.length} buổi đã qua chưa điểm danh</h2>
              <span>Trong 3 tháng gần đây</span>
            </div>
            <LessonList lessons={pending} showDate onOpen={onOpenLesson} />
          </>
        ) : (
          !state.loading && (
            <Empty title="Không còn buổi nào sót trong 3 tháng gần đây" />
          )
        )}
      </section>
    </>
  );
}

function ByStudent({ onOpenLesson, onAdd }) {
  const { students } = useStore();
  const [picked, setPicked] = useState(null);
  const [month, setMonth] = useState(currentMonth());
  const student = students.find((x) => x.id === picked) || students[0];
  const range = monthRange(month);
  const { lessons: all, ...state } = useLessons(range.from, range.to);
  const lessons = all.filter((x) => x.studentId === student?.id);
  const attended = lessons.filter((x) => x.status === "attended");
  const absent = lessons.filter((x) => x.status === "absent").length;

  if (!student) {
    return (
      <section className="panel">
        <Empty title="Chưa có học sinh nào">
          <a className="btn" href="#/students">
            Thêm học sinh
          </a>
        </Empty>
      </section>
    );
  }

  return (
    <>
      <div className="toolbar">
        <select
          className="input"
          aria-label="Học sinh"
          value={student.id}
          onChange={(e) => setPicked(Number(e.target.value))}
        >
          {students.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name} · {x.className}
            </option>
          ))}
        </select>
        <input
          className="input"
          type="month"
          aria-label="Tháng"
          value={month}
          onChange={(e) => e.target.value && setMonth(e.target.value)}
        />
      </div>
      <LoadState {...state} />
      <dl className="figures">
        <div>
          <dt>Tổng số buổi</dt>
          <dd>{lessons.length}</dd>
        </div>
        <div>
          <dt>Đã học</dt>
          <dd>{attended.length}</dd>
        </div>
        <div>
          <dt>Nghỉ</dt>
          <dd>{absent}</dd>
        </div>
        <div>
          <dt>Học phí</dt>
          <dd>{money(sum(attended, (x) => x.fee))}</dd>
        </div>
      </dl>
      <section className="panel">
        {lessons.length ? (
          <table className="table">
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Giờ</th>
                <th>Môn</th>
                <th className="num">Học phí</th>
                <th>Điểm danh</th>
                <th>
                  <span className="sr-only">Sửa</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {lessons.map((x) => (
                <tr key={x.id}>
                  <td className="cell-title">
                    <b>{fullDate(x.lessonDate)}</b>
                    <small>{dayName(x.lessonDate)}</small>
                  </td>
                  <td data-label="Giờ">{x.time}</td>
                  <td data-label="Môn">{x.subject}</td>
                  <td className="num" data-label="Học phí">
                    {x.status === "absent" ? "Không tính" : money(x.fee)}
                  </td>
                  <td>
                    <MarkButtons lesson={x} />
                  </td>
                  <td className="cell-actions">
                    <button
                      className="icon-btn"
                      onClick={() => onOpenLesson(x)}
                      aria-label={`Sửa buổi ${fullDate(x.lessonDate)}`}
                      title="Sửa, dời hoặc xóa buổi"
                    >
                      <Pencil size={17} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          !state.loading && (
            <Empty title="Không có buổi học trong tháng này">
              <button
                className="btn"
                onClick={() => onAdd({ studentId: student.id })}
              >
                Thêm buổi học
              </button>
            </Empty>
          )
        )}
      </section>
    </>
  );
}
