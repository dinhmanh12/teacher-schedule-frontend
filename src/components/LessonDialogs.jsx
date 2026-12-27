import { useState } from "react";
import { Trash2 } from "lucide-react";
import { api } from "../lib/api.js";
import {
  DAYS,
  addDays,
  dayIndex,
  dayName,
  fullDate,
  slotTime,
  today,
} from "../lib/format.js";
import { useStore } from "../store.jsx";
import {
  Dialog,
  Field,
  FormDialog,
  MarkButtons,
  MoneyInput,
  Segmented,
  SuggestField,
} from "./ui.jsx";

function TimeField({ value, onChange }) {
  const { slots } = useStore();
  const [custom, setCustom] = useState(
    !slots.some((x) => slotTime(x) === value)
  );
  const [start = "", end = ""] = value.split(" - ");

  return (
    <>
      <Field label="Giờ học">
        <select
          value={custom ? "custom" : value}
          onChange={(e) => {
            const isCustom = e.target.value === "custom";
            setCustom(isCustom);
            if (!isCustom) onChange(e.target.value);
          }}
        >
          {slots.map((x) => (
            <option key={x.id} value={slotTime(x)}>
              {x.name}: {slotTime(x)}
            </option>
          ))}
          <option value="custom">Giờ khác...</option>
        </select>
      </Field>
      {custom && (
        <div className="field-row">
          <Field
            label="Từ"
            type="time"
            required
            value={start}
            onChange={(e) => onChange(`${e.target.value} - ${end}`)}
          />
          <Field
            label="Đến"
            type="time"
            required
            value={end}
            onChange={(e) => onChange(`${start} - ${e.target.value}`)}
          />
        </div>
      )}
    </>
  );
}

function SubjectRoom({ v, set }) {
  const { subjects } = useStore();

  return (
    <div className="field-row">
      <SuggestField
        label="Môn học"
        options={subjects}
        required
        maxLength={100}
        placeholder="Ví dụ: Toán"
        value={v.subject}
        onChange={(e) => set({ subject: e.target.value })}
      />
      <Field
        label="Phòng (không bắt buộc)"
        maxLength={100}
        value={v.room}
        onChange={(e) => set({ room: e.target.value })}
      />
    </div>
  );
}

/* =============== Thêm: một buổi lẻ hoặc lịch lặp lại hằng tuần =============== */

export function AddLessonDialog({ initial = {}, onClose }) {
  const {
    students,
    classes,
    slots,
    subjects,
    notify,
    refresh,
    refreshLessons,
  } = useStore();
  const active = students.filter((x) => x.active);
  const startDate = initial.date || today();
  const [mode, setMode] = useState(initial.mode || "once");
  const [target, setTarget] = useState(
    // Đang xem một em tạm nghỉ thì không thêm lịch cho em đó được.
    active.some((x) => x.id === initial.studentId)
      ? `s:${initial.studentId}`
      : active[0]
        ? `s:${active[0].id}`
        : ""
  );
  const [v, setV] = useState({
    date: startDate,
    endDate: addDays(startDate, 90),
    days: [dayIndex(startDate)],
    time: initial.time || (slots[0] ? slotTime(slots[0]) : "18:00 - 19:30"),
    subject: subjects.length === 1 ? subjects[0] : "",
    room: "",
    fee: "",
  });
  const set = (changes) => setV((prev) => ({ ...prev, ...changes }));

  const groups = classes
    .map((c) => ({
      name: c.name,
      members: active.filter((x) => x.className === c.name),
    }))
    .filter((x) => x.members.length > 1);

  const save = async () => {
    const studentIds = target.startsWith("c:")
      ? groups.find((x) => x.name === target.slice(2)).members.map((x) => x.id)
      : [Number(target.slice(2))];
    const common = {
      studentIds,
      time: v.time,
      subject: v.subject,
      room: v.room,
    };

    if (mode === "once") {
      await api("/lessons", {
        method: "POST",
        body: { ...common, lessonDate: v.date, fee: v.fee },
      });
      notify("Đã thêm buổi học");
    } else {
      if (!v.days.length) throw new Error("Vui lòng chọn ít nhất một thứ.");

      const { count } = await api("/lessons/recurring", {
        method: "POST",
        body: {
          ...common,
          startDate: v.date,
          endDate: v.endDate,
          daysOfWeek: v.days.map((x) => x + 1),
        },
      });
      notify(`Đã tạo ${count} buổi học`);
    }

    onClose();
    await Promise.all([refreshLessons(), refresh("schedules", "subjects")]);
  };

  if (!active.length) {
    return (
      <Dialog title="Thêm lịch học" onClose={onClose}>
        <div className="dialog-body">
          <p>Chưa có học sinh nào đang học. Hãy thêm học sinh trước.</p>
        </div>
        <div className="dialog-foot">
          <a className="btn btn-primary" href="#/students" onClick={onClose}>
            Tới trang Học sinh
          </a>
        </div>
      </Dialog>
    );
  }

  return (
    <FormDialog
      title="Thêm lịch học"
      onClose={onClose}
      onSubmit={save}
      submitLabel={mode === "once" ? "Thêm buổi học" : "Tạo lịch hằng tuần"}
    >
      <Segmented
        label="Kiểu lịch"
        value={mode}
        onChange={setMode}
        options={[
          ["once", "Một buổi"],
          ["weekly", "Lặp hằng tuần"],
        ]}
      />
      <Field label="Học sinh">
        <select value={target} onChange={(e) => setTarget(e.target.value)}>
          {groups.length > 0 && (
            <optgroup label="Cả lớp">
              {groups.map((x) => (
                <option key={x.name} value={`c:${x.name}`}>
                  Lớp {x.name} ({x.members.length} học sinh)
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label="Từng học sinh">
            {active.map((x) => (
              <option key={x.id} value={`s:${x.id}`}>
                {x.name} · {x.className}
              </option>
            ))}
          </optgroup>
        </select>
      </Field>

      {mode === "once" ? (
        <Field
          label="Ngày học"
          type="date"
          required
          value={v.date}
          onChange={(e) => set({ date: e.target.value })}
        />
      ) : (
        <>
          <DayPicker value={v.days} onChange={(days) => set({ days })} />
          <div className="field-row">
            <Field
              label="Từ ngày"
              type="date"
              required
              value={v.date}
              onChange={(e) => set({ date: e.target.value })}
            />
            <Field
              label="Đến ngày"
              type="date"
              required
              min={v.date}
              value={v.endDate}
              onChange={(e) => set({ endDate: e.target.value })}
            />
          </div>
        </>
      )}

      <TimeField value={v.time} onChange={(time) => set({ time })} />
      <SubjectRoom v={v} set={set} />
      {mode === "once" && (
        <Field
          label="Học phí buổi này"
          hint="Để trống nếu tính theo mức phí của học sinh. Nhập 0 nếu miễn phí."
        >
          <MoneyInput value={v.fee} onChange={(fee) => set({ fee })} />
        </Field>
      )}
    </FormDialog>
  );
}

function DayPicker({ value, onChange }) {
  return (
    <div className="field" role="group" aria-label="Các thứ trong tuần">
      <span>Học vào</span>
      <div className="day-picker">
        {DAYS.map((name, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={value.includes(i)}
            aria-label={name}
            onClick={() =>
              onChange(
                value.includes(i)
                  ? value.filter((x) => x !== i)
                  : [...value, i].sort()
              )
            }
          >
            {i === 6 ? "CN" : `T${i + 2}`}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ========================= Xem, điểm danh, sửa một buổi ========================= */

export function LessonDialog({ lesson, onClose, onEditSchedule }) {
  const { schedules, notify, refresh, refreshLessons, removeLesson } =
    useStore();
  // Chỉ giữ phần đã sửa: điểm danh ngay trong hộp thoại có thể đổi học phí.
  const [edits, setEdits] = useState({});
  const v = {
    lessonDate: lesson.lessonDate,
    time: lesson.time,
    subject: lesson.subject,
    room: lesson.room,
    fee: lesson.fee,
    ...edits,
  };
  const set = (changes) => setEdits((prev) => ({ ...prev, ...changes }));
  const schedule = schedules.find((x) => x.id === lesson.scheduleId);

  const save = async () => {
    await api(`/lessons/${lesson.id}`, {
      method: "PUT",
      body: { ...v, fee: v.fee === "" ? 0 : v.fee },
    });
    onClose();
    notify("Đã lưu buổi học");
    await Promise.all([refreshLessons(), refresh("attendance", "subjects")]);
  };

  return (
    <FormDialog
      title={lesson.studentName}
      onClose={onClose}
      onSubmit={save}
      submitLabel="Lưu thay đổi"
      extra={
        <button
          type="button"
          className="btn btn-quiet-danger push"
          onClick={async () => {
            if (await removeLesson(lesson)) onClose();
          }}
        >
          <Trash2 size={16} />
          Xóa buổi
        </button>
      }
    >
      <div className="lesson-summary">
        <div>
          <b>
            {dayName(lesson.lessonDate)}, {fullDate(lesson.lessonDate)}
          </b>
          <span>
            {lesson.time} · {lesson.subject}
            {lesson.className && ` · Lớp ${lesson.className}`}
          </span>
        </div>
        <MarkButtons lesson={lesson} />
      </div>
      <Field
        label="Dời sang ngày"
        type="date"
        required
        value={v.lessonDate}
        onChange={(e) => set({ lessonDate: e.target.value })}
      />
      <TimeField value={v.time} onChange={(time) => set({ time })} />
      <SubjectRoom v={v} set={set} />
      <Field label="Học phí buổi này">
        <MoneyInput value={v.fee} onChange={(fee) => set({ fee })} />
      </Field>
      {schedule && (
        <p className="hint">
          Các thay đổi ở đây chỉ áp dụng cho buổi này.{" "}
          <button
            type="button"
            className="link"
            onClick={() => onEditSchedule(schedule)}
          >
            Sửa lịch cố định {schedule.day.toLowerCase()} hằng tuần
          </button>
        </p>
      )}
    </FormDialog>
  );
}

/* ============================= Sửa lịch cố định ============================= */

export function ScheduleDialog({ schedule, onClose }) {
  const { notify, refresh, refreshLessons, removeSchedule } = useStore();
  const [v, setV] = useState({
    day: schedule.day,
    time: schedule.time,
    subject: schedule.subject,
    room: schedule.room,
    endDate: schedule.endDate || "",
  });
  const set = (changes) => setV((prev) => ({ ...prev, ...changes }));

  const save = async () => {
    await api(`/schedules/${schedule.id}`, {
      method: "PUT",
      body: {
        ...v,
        studentId: schedule.studentId,
        endDate: v.endDate || null,
      },
    });
    onClose();
    notify("Đã cập nhật lịch cố định");
    await Promise.all([refreshLessons(), refresh("schedules", "subjects")]);
  };

  return (
    <FormDialog
      title={`Lịch cố định: ${schedule.studentName || `Lớp ${schedule.className}`}`}
      onClose={onClose}
      onSubmit={save}
      extra={
        <button
          type="button"
          className="btn btn-quiet-danger push"
          onClick={async () => {
            if (await removeSchedule(schedule)) onClose();
          }}
        >
          <Trash2 size={16} />
          Xóa lịch
        </button>
      }
    >
      <Field label="Thứ">
        <select value={v.day} onChange={(e) => set({ day: e.target.value })}>
          {DAYS.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </Field>
      <TimeField value={v.time} onChange={(time) => set({ time })} />
      <SubjectRoom v={v} set={set} />
      <Field
        label="Học đến ngày"
        type="date"
        min={schedule.startDate}
        value={v.endDate}
        onChange={(e) => set({ endDate: e.target.value })}
        hint="Để trống nếu chưa biết ngày kết thúc."
      />
      <p className="hint">
        Thay đổi áp dụng từ hôm nay. Các buổi đã qua giữ nguyên.
      </p>
    </FormDialog>
  );
}
