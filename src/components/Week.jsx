import { Fragment } from "react";
import { Check, Plus, X } from "lucide-react";
import {
  DAYS,
  addDays,
  dayIndex,
  fullDate,
  monthRange,
  shortDate,
  subjectTone,
  today,
} from "../lib/format.js";

const DAY_SHORT = DAYS.map((_, i) => (i === 6 ? "CN" : `T${i + 2}`));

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
            <span>{DAY_SHORT[i]}</span>
            <b>{date.slice(8)}</b>
            <i>{count || ""}</i>
          </button>
        );
      })}
    </div>
  );
}

/* Các ngày trong tháng; ô trống ở hai đầu cho tròn tuần */
function monthDays(month) {
  const { from, to } = monthRange(month);
  const count = Number(to.slice(8));
  const range = (length) => Array.from({ length }, (_, i) => i);

  return {
    blanks: range(dayIndex(from)),
    tail: range(6 - dayIndex(to)),
    dates: range(count).map((i) => addDays(from, i)),
  };
}

/* Lịch cả tháng trên máy tính: buổi cùng giờ, cùng môn gom thành một khối */
export function MonthTable({ month, lessons, onOpen, onAdd, onPickDay }) {
  const now = today();
  const { blanks, dates, tail } = monthDays(month);

  return (
    <div
      className="week-scroll"
      tabIndex={0}
      role="region"
      aria-label="Bảng tháng"
    >
      <div className="month">
        {DAYS.map((name) => (
          <div key={name} className="month-head">
            {name}
          </div>
        ))}
        {blanks.map((i) => (
          <div key={i} className="month-cell is-blank" />
        ))}
        {dates.map((date) => {
          const groups = new Map();
          for (const x of lessons) {
            if (x.lessonDate !== date) continue;
            const key = `${x.time}|${x.subject}`;
            groups.set(key, [...(groups.get(key) || []), x]);
          }

          return (
            <div
              key={date}
              className={date === now ? "month-cell is-today" : "month-cell"}
            >
              <div className="month-date">
                <button
                  onClick={() => onPickDay(date)}
                  aria-label={`Xem tuần có ngày ${fullDate(date)}`}
                  title="Xem tuần này"
                >
                  {Number(date.slice(8))}
                </button>
                <button
                  className="month-add"
                  onClick={() => onAdd({ date })}
                  aria-label={`Thêm buổi học ngày ${fullDate(date)}`}
                  title="Thêm buổi học"
                >
                  <Plus size={15} />
                </button>
              </div>
              {[...groups].map(([key, items]) => (
                <div
                  key={key}
                  className={`month-group ${subjectTone(items[0].subject)}`}
                >
                  <span title={`${items[0].time}, ${items[0].subject}`}>
                    {items[0].time.slice(0, 5)} {items[0].subject}
                  </span>
                  {items.map((x) => (
                    <button
                      key={x.id}
                      className={`is-${x.status}`}
                      onClick={() => onOpen(x)}
                      title={x.studentName}
                    >
                      <b>{x.studentName}</b>
                      {x.status === "attended" && (
                        <Check size={14} aria-label="Đã học" />
                      )}
                      {x.status === "absent" && (
                        <X size={14} aria-label="Nghỉ" />
                      )}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          );
        })}
        {tail.map((i) => (
          <div key={i} className="month-cell is-blank" />
        ))}
      </div>
    </div>
  );
}

/* Lịch cả tháng trên điện thoại: số buổi từng ngày, bấm để xem bên dưới */
export function MonthStrip({ month, lessons, value, onChange }) {
  const now = today();
  const { blanks, dates } = monthDays(month);

  return (
    <div className="day-strip" role="group" aria-label="Chọn ngày trong tháng">
      {DAY_SHORT.map((name) => (
        <span key={name} className="strip-head">
          {name}
        </span>
      ))}
      {blanks.map((i) => (
        <span key={i} />
      ))}
      {dates.map((date) => {
        const count = lessons.filter((x) => x.lessonDate === date).length;

        return (
          <button
            key={date}
            aria-pressed={value === date}
            aria-label={`${DAYS[dayIndex(date)]} ${shortDate(date)}, ${count} buổi`}
            className={date === now ? "is-today" : ""}
            onClick={() => onChange(date)}
          >
            <b>{Number(date.slice(8))}</b>
            <i>{count || ""}</i>
          </button>
        );
      })}
    </div>
  );
}
