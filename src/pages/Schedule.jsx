import { useState } from "react";
import { CalendarPlus, Pencil } from "lucide-react";
import {
  Empty,
  LoadState,
  MarkButtons,
  PageHead,
  Segmented,
  Stepper,
} from "../components/ui.jsx";
import {
  DayStrip,
  MonthStrip,
  MonthTable,
  WeekTable,
} from "../components/Week.jsx";
import {
  DAYS,
  addDays,
  addMonths,
  dayName,
  fullDate,
  mondayOf,
  monthLabel,
  monthRange,
  shortDate,
  subjectTone,
  today,
  weekOf,
} from "../lib/format.js";
import { useLessons, useStore } from "../store.jsx";

export default function Schedule({ onAdd, onOpenLesson, onEditSchedule }) {
  const { students, slots, schedules } = useStore();
  const [view, setView] = useState("week");
  const [studentId, setStudentId] = useState("");
  const [day, setDay] = useState(today());

  const monday = mondayOf(day);
  const dates = weekOf(monday);
  const month = day.slice(0, 7);
  const range =
    view === "month" ? monthRange(month) : { from: monday, to: dates[6] };
  const { lessons: all, ...state } = useLessons(range.from, range.to);
  const matches = (x) => !studentId || x.studentId === Number(studentId);
  const lessons = all.filter(matches);
  const fixed = schedules.filter(matches);
  const add = (initial) =>
    onAdd({ ...initial, studentId: Number(studentId) || undefined });

  const moveMonth = (amount) => {
    const next = addMonths(month, amount);
    setDay(today().startsWith(next) ? today() : `${next}-01`);
  };
  const dayAgenda = (
    <DayAgenda
      date={day}
      lessons={lessons.filter((x) => x.lessonDate === day)}
      loading={state.loading}
      onOpen={onOpenLesson}
      onAdd={add}
    />
  );

  return (
    <>
      <PageHead
        title="Thời gian biểu"
        desc="Bấm vào một buổi để điểm danh, dời ngày hoặc sửa."
      >
        <button
          className="btn btn-primary"
          onClick={() =>
            add(view === "fixed" ? { mode: "weekly" } : { date: day })
          }
        >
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
            ["week", "Theo tuần"],
            ["month", "Theo tháng"],
            ["fixed", "Lịch cố định"],
          ]}
        />
        <select
          className="input"
          aria-label="Lọc theo học sinh"
          value={studentId}
          onChange={(e) => setStudentId(e.target.value)}
        >
          <option value="">Tất cả học sinh</option>
          {students.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name} · {x.className}
            </option>
          ))}
        </select>
        {view === "week" && (
          <Stepper
            label={`${shortDate(monday)} đến ${fullDate(dates[6])}`}
            onPrev={() => setDay(addDays(day, -7))}
            onNext={() => setDay(addDays(day, 7))}
            onReset={() => setDay(today())}
            resetLabel="Tuần này"
          />
        )}
        {view === "month" && (
          <Stepper
            label={`Tháng ${monthLabel(month)}`}
            onPrev={() => moveMonth(-1)}
            onNext={() => moveMonth(1)}
            onReset={() => setDay(today())}
            resetLabel="Tháng này"
          />
        )}
      </div>

      {view === "week" && (
        <>
          <LoadState {...state} />
          <div className="only-wide">
            <WeekTable
              dates={dates}
              lessons={lessons}
              slots={slots}
              describe={(x) => ({
                title: x.studentName,
                detail: [x.subject, x.room].filter(Boolean).join(" · "),
              })}
              onOpen={onOpenLesson}
              onAdd={add}
            />
          </div>
          <div className="only-narrow">
            <DayStrip
              dates={dates}
              lessons={lessons}
              value={day}
              onChange={setDay}
            />
            {dayAgenda}
          </div>
        </>
      )}
      {view === "month" && (
        <>
          <LoadState {...state} />
          <div className="only-wide">
            <MonthTable
              month={month}
              lessons={lessons}
              onOpen={onOpenLesson}
              onAdd={add}
              onPickDay={(date) => {
                setDay(date);
                setView("week");
              }}
            />
          </div>
          <div className="only-narrow">
            <MonthStrip
              month={month}
              lessons={lessons}
              value={day}
              onChange={setDay}
            />
            {dayAgenda}
          </div>
        </>
      )}
      {view === "fixed" && (
        <FixedSchedules items={fixed} onEdit={onEditSchedule} onAdd={add} />
      )}
    </>
  );
}

function DayAgenda({ date, lessons, loading, onOpen, onAdd }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>
          {dayName(date)}, {fullDate(date)}
        </h2>
      </div>
      {lessons.length ? (
        <ul className="agenda">
          {lessons.map((x) => (
            <li key={x.id} className={subjectTone(x.subject)}>
              <button className="agenda-main" onClick={() => onOpen(x)}>
                <time>{x.time}</time>
                <b>{x.studentName}</b>
                <span>
                  {x.subject}
                  {x.room && ` · ${x.room}`}
                </span>
              </button>
              <MarkButtons lesson={x} />
            </li>
          ))}
        </ul>
      ) : (
        !loading && (
          <Empty title="Ngày này trống lịch">
            <button className="btn" onClick={() => onAdd({ date })}>
              Thêm buổi học
            </button>
          </Empty>
        )
      )}
    </section>
  );
}

function FixedSchedules({ items, onEdit, onAdd }) {
  if (!items.length) {
    return (
      <section className="panel">
        <Empty title="Chưa có lịch cố định">
          <p>Tạo lịch lặp hằng tuần để không phải thêm từng buổi.</p>
          <button className="btn" onClick={() => onAdd({ mode: "weekly" })}>
            Tạo lịch hằng tuần
          </button>
        </Empty>
      </section>
    );
  }

  return (
    <div className="fixed-days">
      {DAYS.map((day) => ({
        day,
        list: items.filter((x) => x.day === day),
      }))
        .filter((x) => x.list.length)
        .map(({ day, list }) => (
          <section className="panel" key={day}>
            <div className="panel-head">
              <h2>{day}</h2>
              <span>{list.length} lịch</span>
            </div>
            <ul className="rows">
              {list.map((x) => (
                <li key={x.id}>
                  <div>
                    <b>{x.studentName || `Lớp ${x.className}`}</b>
                    <span>
                      {x.time} · {x.subject}
                      {x.endDate && ` · đến ${fullDate(x.endDate)}`}
                    </span>
                  </div>
                  <button
                    className="icon-btn"
                    onClick={() => onEdit(x)}
                    aria-label={`Sửa lịch ${x.subject} của ${x.studentName}`}
                  >
                    <Pencil size={17} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </div>
  );
}
