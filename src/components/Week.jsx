import { Fragment } from "react";
import { Check, Plus, X } from "lucide-react";
import {
  DAYS,
  dayIndex,
  shortDate,
  subjectTone,
  today,
} from "../lib/format.js";

export function StatusMark({ status }) {
  if (status === "attended") {
    return (
      <span className="status status-yes">
        <Check size={12} /> Đã học
      </span>
    );
  }
  if (status === "absent") {
    return (
      <span className="status status-no">
        <X size={12} /> Nghỉ
      </span>
    );
  }
  return null;
}

function Chip({ lesson, title, detail, onOpen }) {
  const Tag = onOpen ? "button" : "div";

  return (
    <Tag
      className={`chip ${subjectTone(lesson.subject)} is-${lesson.status}`}
      onClick={onOpen && (() => onOpen(lesson))}
    >
      <b>{title}</b>
      {detail && <span>{detail}</span>}
      <StatusMark status={lesson.status} />
    </Tag>
  );
}

/*
 * Bảng tuần trên máy tính. Hàng là các khung giờ trong Cài đặt cộng với mọi giờ
 * thực có trong tuần, nên buổi học đặt giờ riêng không bao giờ bị ẩn.
 */
export function WeekTable({ dates, lessons, slots, describe, onOpen, onAdd }) {
  const names = new Map(
    slots.map((x) => [`${x.startTime} - ${x.endTime}`, x.name])
  );
  const times = [
    ...new Set([...names.keys(), ...lessons.map((x) => x.time)]),
  ].sort();
  const now = today();

  return (
    <div className="week-scroll" tabIndex={0} role="region" aria-label="Bảng tuần">
      <div className="week">
        <div className="week-corner" />
        {dates.map((date, i) => (
          <div key={date} className={date === now ? "week-day is-today" : "week-day"}>
            <span>{DAYS[i]}</span>
            <b>{shortDate(date)}</b>
          </div>
        ))}
        {times.map((time) => (
          <Fragment key={time}>
            <div className="week-time">
              <b>{time.split(" - ")[0]}</b>
              <span>{time.split(" - ")[1]}</span>
              {names.get(time) && <small>{names.get(time)}</small>}
            </div>
            {dates.map((date) => {
              const items = lessons.filter(
                (x) => x.lessonDate === date && x.time === time
              );

              return (
                <div
                  key={date}
                  className={date === now ? "week-cell is-today" : "week-cell"}
                >
                  {items.map((x) => (
                    <Chip key={x.id} lesson={x} {...describe(x)} onOpen={onOpen} />
                  ))}
                  {onAdd && (
                    <button
                      className={items.length ? "week-add is-small" : "week-add"}
                      onClick={() => onAdd({ date, time })}
                      aria-label={`Thêm buổi học ${DAYS[dayIndex(date)]} ${shortDate(date)}, ${time}`}
                    >
                      <Plus size={16} />
                    </button>
                  )}
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

/* Trên điện thoại: chọn ngày ở hàng trên, xem danh sách buổi học bên dưới */
export function DayStrip({ dates, lessons, value, onChange }) {
  const now = today();

  return (
    <div className="day-strip" role="group" aria-label="Chọn ngày trong tuần">
      {dates.map((date, i) => {
        const count = lessons.filter((x) => x.lessonDate === date).length;

        return (
          <button
            key={date}
            aria-pressed={value === date}
            aria-label={`${DAYS[i]} ${shortDate(date)}, ${count} buổi`}
            className={date === now ? "is-today" : ""}
            onClick={() => onChange(date)}
          >
            <span>{i === 6 ? "CN" : `T${i + 2}`}</span>
            <b>{date.slice(8)}</b>
            <i>{count || ""}</i>
          </button>
        );
      })}
    </div>
  );
}
