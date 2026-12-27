import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { api } from "./lib/api.js";
import { monthRange, monthsBetween, sum } from "./lib/format.js";

const StoreContext = createContext(null);

export const useStore = () => useContext(StoreContext);

const EMPTY = {
  students: [],
  classes: [],
  subjects: [],
  schedules: [],
  slots: [],
  attendance: [],
  payments: [],
  settings: {},
};

const ENDPOINTS = {
  students: "/students",
  classes: "/classes",
  subjects: "/subjects",
  schedules: "/schedules",
  slots: "/time-slots",
  attendance: "/attendance",
  payments: "/payments",
  settings: "/settings",
};

/*
 * Dữ liệu cũ có thể chứa các buổi trùng y hệt do từng bị bấm tạo hai lần.
 * Chỉ hiện một buổi, ưu tiên buổi đã điểm danh.
 */
function dedupeLessons(items) {
  const seen = new Map();

  for (const lesson of items) {
    const key = [
      lesson.studentId,
      lesson.lessonDate,
      lesson.time.trim(),
      lesson.subject.trim().toLowerCase(),
    ].join("|");
    const other = seen.get(key);

    if (!other || (other.status === "pending" && lesson.status !== "pending")) {
      seen.set(key, lesson);
    }
  }

  return [...seen.values()].sort(
    (a, b) =>
      a.lessonDate.localeCompare(b.lessonDate) ||
      a.time.localeCompare(b.time) ||
      a.studentName.localeCompare(b.studentName, "vi")
  );
}

// Mở lại tab sau ngần này thì tải lại, phòng khi đã điểm danh ở máy khác.
const REFRESH_AFTER = 5 * 60 * 1000;

/*
 * Bản cũ chỉ lưu môn học và ảnh QR trên từng trình duyệt.
 * Chuyển chúng lên máy chủ một lần để máy nào cũng thấy.
 */
async function moveLocalDataToServer(settings) {
  try {
    const subjects = JSON.parse(
      localStorage.getItem("teacher_subjects") || "[]"
    );
    for (const name of subjects) {
      if (String(name).trim()) {
        await api("/subjects", { method: "POST", body: { name } });
      }
    }
    localStorage.removeItem("teacher_subjects");

    const qrCode = localStorage.getItem("teacher_qr_code");
    let next = settings;
    if (qrCode && !settings.qrCode) {
      next = await api("/settings", {
        method: "PUT",
        body: { ...settings, qrCode },
      });
    }
    localStorage.removeItem("teacher_qr_code");

    return { settings: next, moved: subjects.length > 0 };
  } catch (error) {
    console.error("Chưa chuyển được dữ liệu cũ:", error);
    return { settings, moved: false };
  }
}

export function StoreProvider({ children }) {
  const [data, setData] = useState(EMPTY);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [lessonsByMonth, setLessonsByMonth] = useState({});
  const [lessonError, setLessonError] = useState("");
  const [toast, setToast] = useState(null);
  const [question, setQuestion] = useState(null);
  const [stale, setStale] = useState(false);
  const requested = useRef(new Set());
  const loadedMonths = useRef(new Set());
  const loadedAt = useRef(0);
  // Tăng sau mỗi lần điểm danh: dữ liệu xin trước đó đã cũ, phải xin lại.
  const marks = useRef(0);
  const latestFetch = useRef({});

  const notify = useCallback((message, kind = "success") => {
    setToast({ message, kind, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(
      () => setToast(null),
      toast.kind === "error" ? 6000 : 2600
    );
    return () => clearTimeout(timer);
  }, [toast]);

  /* Hỏi xác nhận: const yes = await ask({ title, body, confirm }) */
  const ask = useCallback(
    (options) =>
      new Promise((resolve) => {
        setQuestion({
          ...options,
          answer: (value) => {
            setQuestion(null);
            resolve(value);
          },
        });
      }),
    []
  );

  /*
   * Tải lại một vài phần dữ liệu mà không làm chớp hay mất trạng thái trang.
   * Không ném lỗi: việc lưu trước đó đã xong, báo thất bại sẽ khiến người dùng
   * lưu lại lần nữa (ví dụ thu tiền hai lần).
   */
  const refresh = useCallback(async (...keys) => {
    const before = marks.current;

    try {
      const values = await Promise.all(keys.map((key) => api(ENDPOINTS[key])));
      if (marks.current !== before) return refresh(...keys);

      setData((prev) => ({
        ...prev,
        ...Object.fromEntries(keys.map((key, i) => [key, values[i]])),
      }));
      return true;
    } catch {
      setStale(true);
      return false;
    }
  }, []);

  const loadAll = useCallback(async () => {
    setStatus("loading");
    setError("");

    try {
      const keys = Object.keys(ENDPOINTS);
      const values = await Promise.all(keys.map((key) => api(ENDPOINTS[key])));
      const next = Object.fromEntries(keys.map((key, i) => [key, values[i]]));
      const local = await moveLocalDataToServer(next.settings);

      next.settings = local.settings;
      if (local.moved) next.subjects = await api(ENDPOINTS.subjects);

      setData(next);
      loadedAt.current = Date.now();
      setStatus("ready");
    } catch (e) {
      setError(e.message);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const fetchMonths = useCallback(async (months) => {
    const before = marks.current;
    const token = {};

    months.forEach((month) => {
      requested.current.add(month);
      latestFetch.current[month] = token;
    });
    setLessonError("");

    try {
      const results = await Promise.all(
        months.map((month) => {
          const { from, to } = monthRange(month);
          return api(`/lessons?from=${from}&to=${to}`);
        })
      );
      // Bỏ qua tháng đã có lần tải mới hơn.
      const current = months.filter(
        (month) => latestFetch.current[month] === token
      );
      if (marks.current !== before) return fetchMonths(current);

      current.forEach((month) => loadedMonths.current.add(month));
      setLessonsByMonth((prev) => ({
        ...prev,
        ...Object.fromEntries(
          current.map((month) => [month, results[months.indexOf(month)]])
        ),
      }));
      return true;
    } catch (e) {
      // Tháng chưa từng tải được thì để lần xem sau xin lại.
      months
        .filter((month) => !loadedMonths.current.has(month))
        .forEach((month) => requested.current.delete(month));
      setLessonError(e.message);
      return false;
    }
  }, []);

  const needMonths = useCallback(
    (months) => {
      const missing = months.filter((month) => !requested.current.has(month));
      if (missing.length) fetchMonths(missing);
    },
    [fetchMonths]
  );

  const refreshLessons = useCallback(async () => {
    const done = await fetchMonths([...requested.current]);
    if (!done) setStale(true);
    return done;
  }, [fetchMonths]);

  const refreshAll = useCallback(async () => {
    loadedAt.current = Date.now();
    const done = await Promise.all([
      refresh(...Object.keys(ENDPOINTS)),
      refreshLessons(),
    ]);
    if (done.every(Boolean)) setStale(false);
  }, [refresh, refreshLessons]);

  useEffect(() => {
    if (status !== "ready") return undefined;

    const update = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - loadedAt.current > REFRESH_AFTER
      ) {
        refreshAll();
      }
    };
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, [status, refreshAll]);

  const mark = useCallback(
    async (lessons, nextStatus) => {
      try {
        const { results } = await api("/attendance", {
          method: "POST",
          body: {
            items: lessons.map((x) => ({ lessonId: x.id, status: nextStatus })),
          },
        });
        const changed = new Map(results.map((x) => [x.lesson.id, x]));
        marks.current += 1;

        setLessonsByMonth((prev) =>
          Object.fromEntries(
            Object.entries(prev).map(([month, items]) => [
              month,
              items.map((x) => changed.get(x.id)?.lesson || x),
            ])
          )
        );
        setData((prev) => ({
          ...prev,
          attendance: [
            ...results.map((x) => x.attendance).filter(Boolean),
            ...prev.attendance.filter((x) => !changed.has(x.lessonId)),
          ],
        }));

        if (lessons.length > 1) {
          notify(`Đã điểm danh ${lessons.length} buổi`);
        }
      } catch (e) {
        notify(e.message, "error");
      }
    },
    [notify]
  );

  const removeLesson = useCallback(
    async (lesson) => {
      const yes = await ask({
        title: "Xóa buổi học này?",
        body: `${lesson.studentName}, ${lesson.subject}, ${lesson.time}. Điểm danh và học phí của buổi này cũng bị xóa.`,
        confirm: "Xóa buổi",
      });
      if (!yes) return false;

      try {
        await api(`/lessons/${lesson.id}`, { method: "DELETE" });
        await Promise.all([refreshLessons(), refresh("attendance")]);
        notify("Đã xóa buổi học");
        return true;
      } catch (e) {
        notify(e.message, "error");
        return false;
      }
    },
    [ask, notify, refresh, refreshLessons]
  );

  const removeSchedule = useCallback(
    async (schedule) => {
      const yes = await ask({
        title: "Xóa lịch cố định này?",
        body: `${schedule.studentName || schedule.className}, ${schedule.subject}, ${schedule.day} ${schedule.time}. Các buổi sắp tới chưa điểm danh sẽ bị gỡ, buổi đã qua được giữ lại.`,
        confirm: "Xóa lịch",
      });
      if (!yes) return false;

      try {
        await api(`/schedules/${schedule.id}`, { method: "DELETE" });
        await Promise.all([refreshLessons(), refresh("schedules")]);
        notify("Đã xóa lịch cố định");
        return true;
      } catch (e) {
        notify(e.message, "error");
        return false;
      }
    },
    [ask, notify, refresh, refreshLessons]
  );

  /* Học phí một học sinh trong tháng, theo mức phí đã chốt của từng buổi */
  const feesOf = useCallback(
    (student, month) => {
      const lessons = data.attendance
        .filter(
          (x) =>
            x.studentId === student.id &&
            x.status === "attended" &&
            x.lessonDate.startsWith(month)
        )
        .sort(
          (a, b) =>
            a.lessonDate.localeCompare(b.lessonDate) ||
            String(a.time).localeCompare(String(b.time))
        );
      const payments = data.payments.filter(
        (x) => x.studentId === student.id && x.month.slice(0, 7) === month
      );
      const total = sum(lessons, (x) => x.fee);
      const paid = sum(payments, (x) => x.amount);

      return { lessons, payments, total, paid, remaining: total - paid };
    },
    [data.attendance, data.payments]
  );

  const value = useMemo(
    () => ({
      ...data,
      status,
      error,
      loadAll,
      refresh,
      refreshAll,
      stale,
      notify,
      ask,
      toast,
      question,
      lessonsByMonth,
      lessonError,
      needMonths,
      refreshLessons,
      mark,
      removeLesson,
      removeSchedule,
      feesOf,
    }),
    [
      data,
      status,
      error,
      loadAll,
      refresh,
      refreshAll,
      stale,
      notify,
      ask,
      toast,
      question,
      lessonsByMonth,
      lessonError,
      needMonths,
      refreshLessons,
      mark,
      removeLesson,
      removeSchedule,
      feesOf,
    ]
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

/* Buổi học trong khoảng ngày bất kỳ; tự tải các tháng còn thiếu */
export function useLessons(from, to) {
  const { lessonsByMonth, lessonError, needMonths } = useStore();
  const months = useMemo(() => monthsBetween(from, to), [from, to]);

  useEffect(() => {
    needMonths(months);
  }, [months, needMonths]);

  const lessons = useMemo(
    () =>
      dedupeLessons(
        months
          .flatMap((month) => lessonsByMonth[month] || [])
          .filter((x) => x.lessonDate >= from && x.lessonDate <= to)
      ),
    [months, lessonsByMonth, from, to]
  );

  const missing = months.some((month) => !lessonsByMonth[month]);

  return {
    lessons,
    loading: missing && !lessonError,
    error: missing ? lessonError : "",
    retry: () => needMonths(months),
  };
}
