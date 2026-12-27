import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  ClipboardCheck,
  House,
  Menu,
  School,
  Settings as SettingsIcon,
  Users,
  Wallet,
} from "lucide-react";
import {
  AddLessonDialog,
  LessonDialog,
  ScheduleDialog,
} from "./components/LessonDialogs.jsx";
import { Logo } from "./components/Logo.jsx";
import { ConfirmDialog, Field, Toast } from "./components/ui.jsx";
import { api, setToken, setUnauthorizedHandler } from "./lib/api.js";
import Attendance from "./pages/Attendance.jsx";
import Classes from "./pages/Classes.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Fees from "./pages/Fees.jsx";
import Public from "./pages/Public.jsx";
import Schedule from "./pages/Schedule.jsx";
import Settings from "./pages/Settings.jsx";
import Students from "./pages/Students.jsx";
import { StoreProvider, useStore } from "./store.jsx";

const PAGES = [
  ["dashboard", "Hôm nay", House, Dashboard],
  ["schedule", "Thời gian biểu", CalendarDays, Schedule],
  ["attendance", "Điểm danh", ClipboardCheck, Attendance],
  ["fees", "Học phí", Wallet, Fees],
  ["students", "Học sinh", Users, Students],
  ["classes", "Lớp học", School, Classes],
  ["settings", "Cài đặt", SettingsIcon, Settings],
];

// Bốn trang dùng hằng ngày nằm ở thanh dưới trên điện thoại.
const TAB_COUNT = 4;

/* Trang hiện tại nằm trong địa chỉ: tải lại hay bấm Quay lại không bị mất */
function usePage() {
  const read = () => {
    const key = location.hash.replace(/^#\//, "");
    return PAGES.some(([x]) => x === key) ? key : "dashboard";
  };
  const [page, setPage] = useState(read);

  useEffect(() => {
    const update = () => {
      setPage(read());
      scrollTo(0, 0);
    };
    addEventListener("hashchange", update);
    return () => removeEventListener("hashchange", update);
  }, []);

  return page;
}

export default function App() {
  const share = /^\/share\/([^/]+)/.exec(location.pathname);
  return share ? <Public token={share[1]} /> : <Admin />;
}

function Admin() {
  const [auth, setAuth] = useState(null);
  const [error, setError] = useState("");

  const check = useCallback(async () => {
    setError("");
    try {
      setAuth(await api("/auth"));
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => setAuth({ required: true, signedIn: false }));
    check();
  }, [check]);

  if (!auth) return <Waiting error={error} retry={check} />;
  if (!auth.signedIn) {
    return (
      <Login onDone={() => setAuth({ required: true, signedIn: true })} />
    );
  }

  return (
    <StoreProvider>
      <Shell
        auth={auth}
        onLogout={() => {
          setToken(null);
          check();
        }}
      />
    </StoreProvider>
  );
}

function Waiting({ error, retry }) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <main className="center">
      <Logo />
      {error ? (
        <>
          <h1>Chưa tải được dữ liệu</h1>
          <p role="alert">{error}</p>
          <button className="btn btn-primary" onClick={retry}>
            Thử lại
          </button>
        </>
      ) : (
        <p role="status">
          Đang tải dữ liệu...
          {slow && " Máy chủ đang khởi động, có thể mất khoảng một phút."}
        </p>
      )}
    </main>
  );
}

function Login({ onDone }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { token } = await api("/login", {
        method: "POST",
        body: { password },
      });
      setToken(token);
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <main className="center">
      <Logo />
      <h1>Đăng nhập trang quản lý</h1>
      <form className="login" onSubmit={submit}>
        <Field
          label="Mật khẩu"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && (
          <p className="debt" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary" disabled={busy}>
          {busy ? "Đang kiểm tra..." : "Đăng nhập"}
        </button>
      </form>
    </main>
  );
}

function Shell({ auth, onLogout }) {
  const { status, error, loadAll, settings, stale, refreshAll } = useStore();
  const page = usePage();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);

  useEffect(() => setMenuOpen(false), [page]);

  if (status !== "ready") return <Waiting error={error} retry={loadAll} />;

  const [, , , Page] = PAGES.find(([key]) => key === page);

  const link = ([key, label, Icon]) => (
    <a
      key={key}
      href={`#/${key}`}
      aria-current={page === key ? "page" : undefined}
    >
      <Icon size={20} />
      <span>{label}</span>
    </a>
  );

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <Logo />
          <span>Teacher Schedule</span>
        </div>
        <nav aria-label="Trang">{PAGES.map(link)}</nav>
        <div className="teacher">
          <b>{settings.teacherName || "Giáo viên"}</b>
          {settings.teacherPhone && <span>{settings.teacherPhone}</span>}
        </div>
      </aside>

      <main className="content">
        {stale && (
          <div className="notice notice-warn" role="alert">
            <AlertCircle size={18} />
            <span>Mạng chập chờn nên trang này có thể chưa phải bản mới nhất.</span>
            <button className="btn btn-small" onClick={refreshAll}>
              Tải lại
            </button>
          </div>
        )}
        <Page
          auth={auth}
          onLogout={onLogout}
          onAdd={(initial) => setDialog({ type: "add", initial })}
          onOpenLesson={(lesson) => setDialog({ type: "lesson", lesson })}
          onEditSchedule={(schedule) =>
            setDialog({ type: "schedule", schedule })
          }
        />
      </main>

      {menuOpen && (
        <nav className="more" aria-label="Trang khác">
          {PAGES.slice(TAB_COUNT).map(link)}
        </nav>
      )}
      <nav className="tabbar" aria-label="Trang">
        {PAGES.slice(0, TAB_COUNT).map(link)}
        <button
          aria-expanded={menuOpen}
          className={
            PAGES.slice(TAB_COUNT).some(([key]) => key === page)
              ? "is-current"
              : ""
          }
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <Menu size={20} />
          <span>Thêm</span>
        </button>
      </nav>

      {dialog?.type === "add" && (
        <AddLessonDialog initial={dialog.initial} onClose={close} />
      )}
      {dialog?.type === "lesson" && (
        <OpenLesson
          lesson={dialog.lesson}
          onClose={close}
          onEditSchedule={(schedule) =>
            setDialog({ type: "schedule", schedule })
          }
        />
      )}
      {dialog?.type === "schedule" && (
        <ScheduleDialog schedule={dialog.schedule} onClose={close} />
      )}
      <ConfirmDialog />
      <Toast />
    </div>
  );
}

/* Giữ hộp thoại đồng bộ khi điểm danh ngay bên trong nó */
function OpenLesson({ lesson, ...props }) {
  const { lessonsByMonth } = useStore();
  const latest = Object.values(lessonsByMonth)
    .flat()
    .find((x) => x.id === lesson.id);

  return <LessonDialog lesson={latest || lesson} {...props} />;
}
