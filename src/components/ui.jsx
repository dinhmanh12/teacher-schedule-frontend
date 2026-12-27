import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { number } from "../lib/format.js";
import { useStore } from "../store.jsx";

export function PageHead({ title, desc, children }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {desc && <p>{desc}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <b>{title}</b>
      {children && <div>{children}</div>}
    </div>
  );
}

export function LoadState({ loading, error, retry }) {
  if (error) {
    return (
      <div className="notice notice-error" role="alert">
        <AlertCircle size={18} />
        <span>{error}</span>
        <button className="btn btn-small" onClick={retry}>
          Thử lại
        </button>
      </div>
    );
  }

  return loading ? (
    <p className="loading-line" role="status">
      Đang tải lịch...
    </p>
  ) : null;
}

export function Segmented({ value, onChange, options, label }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function Stepper({ label, onPrev, onNext, onReset, resetLabel }) {
  return (
    <div className="stepper">
      <button className="icon-btn" onClick={onPrev} aria-label="Trước">
        <ChevronLeft size={18} />
      </button>
      <b>{label}</b>
      <button className="icon-btn" onClick={onNext} aria-label="Sau">
        <ChevronRight size={18} />
      </button>
      {onReset && (
        <button className="btn btn-small" onClick={onReset}>
          {resetLabel}
        </button>
      )}
    </div>
  );
}

/* ------------------------------- Ô nhập liệu ------------------------------- */

export function Field({ label, hint, children, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children || <input {...props} />}
      {hint && <small>{hint}</small>}
    </label>
  );
}

/* Ô chọn có gợi ý nhưng vẫn gõ được giá trị mới */
export function SuggestField({ label, hint, options, ...props }) {
  const id = useId();

  return (
    <Field label={label} hint={hint}>
      <input list={id} autoComplete="off" {...props} />
      <datalist id={id}>
        {options.map((x) => (
          <option key={x} value={x} />
        ))}
      </datalist>
    </Field>
  );
}

/* Ô tiền: hiện 100.000 khi gõ, trả về số nguyên hoặc "" */
export function MoneyInput({ value, onChange, ...props }) {
  return (
    <span className="money-input">
      <input
        inputMode="numeric"
        autoComplete="off"
        value={value === "" || value === null ? "" : number(value)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
          onChange(digits === "" ? "" : Number(digits));
        }}
        {...props}
      />
      <i>đ</i>
    </span>
  );
}

/* --------------------------------- Hộp thoại -------------------------------- */

export function Dialog({ title, onClose, children, wide }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={wide ? "dialog dialog-wide" : "dialog"}
      aria-labelledby={titleId}
      onCancel={(e) => {
        if (e.target !== ref.current) return;
        e.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-head">
        <h2 id={titleId}>{title}</h2>
        <button
          type="button"
          className="icon-btn"
          onClick={onClose}
          aria-label="Đóng"
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

/*
 * Hộp thoại có biểu mẫu: chống bấm lưu hai lần, hiện lỗi ngay trong hộp thoại
 * và giữ nguyên những gì đã nhập khi lưu thất bại.
 */
export function FormDialog({
  title,
  onClose,
  onSubmit,
  submitLabel = "Lưu",
  extra,
  children,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      await onSubmit();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="dialog-body">
          {children}
          {error && (
            <div className="notice notice-error" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}
        </div>
        <div className="dialog-foot">
          {extra}
          <button type="button" className="btn" onClick={onClose}>
            Hủy
          </button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Đang lưu..." : submitLabel}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function ConfirmDialog() {
  const { question } = useStore();

  if (!question) return null;

  return (
    <Dialog title={question.title} onClose={() => question.answer(false)}>
      <div className="dialog-body">
        <p>{question.body}</p>
      </div>
      <div className="dialog-foot">
        <button className="btn" onClick={() => question.answer(false)}>
          Hủy
        </button>
        <button
          className="btn btn-danger"
          onClick={() => question.answer(true)}
        >
          {question.confirm}
        </button>
      </div>
    </Dialog>
  );
}

/* popover: nằm trên cả hộp thoại đang mở */
export function Toast() {
  const { toast } = useStore();
  const ref = useRef(null);

  useEffect(() => {
    if (toast) ref.current?.showPopover?.();
  }, [toast]);

  if (!toast) return null;

  return (
    <div
      key={toast.id}
      ref={ref}
      popover="manual"
      className={`toast toast-${toast.kind}`}
      role={toast.kind === "error" ? "alert" : "status"}
    >
      {toast.kind === "error" ? <AlertCircle size={18} /> : <Check size={18} />}
      {toast.message}
    </div>
  );
}

/* Hai nút điểm danh; bấm lại nút đang chọn để bỏ điểm danh */
export function MarkButtons({ lesson }) {
  const { mark } = useStore();
  const [busy, setBusy] = useState(false);

  const set = async (status) => {
    setBusy(true);
    await mark([lesson], lesson.status === status ? "pending" : status);
    setBusy(false);
  };

  return (
    <div
      className="mark"
      role="group"
      aria-label={`Điểm danh ${lesson.studentName}`}
    >
      <button
        type="button"
        className="mark-yes"
        aria-pressed={lesson.status === "attended"}
        disabled={busy}
        onClick={() => set("attended")}
      >
        <Check size={15} />
        Đã học
      </button>
      <button
        type="button"
        className="mark-no"
        aria-pressed={lesson.status === "absent"}
        disabled={busy}
        onClick={() => set("absent")}
      >
        <X size={15} />
        Nghỉ
      </button>
    </div>
  );
}
