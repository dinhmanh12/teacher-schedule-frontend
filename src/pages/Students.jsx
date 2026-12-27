import { useState } from "react";
import { Copy, Link2, Pencil, Search, Trash2, UserPlus } from "lucide-react";
import {
  Dialog,
  Empty,
  Field,
  FormDialog,
  MoneyInput,
  PageHead,
  SuggestField,
} from "../components/ui.jsx";
import { api } from "../lib/api.js";
import { byName, currentMonth, money, searchable } from "../lib/format.js";
import { useStore } from "../store.jsx";

export default function Students() {
  const { students, classes, feesOf, ask, notify, refresh, refreshLessons } =
    useStore();
  const [query, setQuery] = useState("");
  const [className, setClassName] = useState("");
  const [editing, setEditing] = useState(null);
  const [link, setLink] = useState(null);

  const list = students
    .filter(
      (x) =>
        (!className || x.className === className) &&
        searchable(`${x.name} ${x.className} ${x.phone}`).includes(
          searchable(query).trim()
        )
    )
    .sort((a, b) => b.active - a.active || byName(a, b));

  const remove = async (student) => {
    const yes = await ask({
      title: `Xóa ${student.name}?`,
      body: "Toàn bộ lịch học, điểm danh và học phí của học sinh này sẽ bị xóa vĩnh viễn. Nếu học sinh chỉ nghỉ một thời gian, hãy sửa và chọn Tạm nghỉ.",
      confirm: "Xóa học sinh",
    });
    if (!yes) return;

    try {
      await api(`/students/${student.id}`, { method: "DELETE" });
      await Promise.all([
        refresh("students", "schedules", "attendance", "payments"),
        refreshLessons(),
      ]);
      notify("Đã xóa học sinh");
    } catch (e) {
      notify(e.message, "error");
    }
  };

  const share = async (student) => {
    try {
      const { token } = await api("/share-links", {
        method: "POST",
        body: { studentId: student.id },
      });
      setLink({ student, url: `${location.origin}/share/${token}` });
    } catch (e) {
      notify(e.message, "error");
    }
  };

  return (
    <>
      <PageHead
        title="Học sinh"
        desc={`${students.filter((x) => x.active).length} học sinh đang học`}
      >
        <button className="btn btn-primary" onClick={() => setEditing({})}>
          <UserPlus size={17} />
          Thêm học sinh
        </button>
      </PageHead>

      <div className="toolbar">
        <label className="search">
          <Search size={17} />
          <input
            type="search"
            placeholder="Tìm theo tên, lớp, số điện thoại"
            aria-label="Tìm học sinh"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select
          className="input"
          aria-label="Lọc theo lớp"
          value={className}
          onChange={(e) => setClassName(e.target.value)}
        >
          <option value="">Tất cả lớp</option>
          {classes.map((x) => (
            <option key={x.id}>{x.name}</option>
          ))}
        </select>
      </div>

      <section className="panel">
        {list.length ? (
          <table className="table">
            <thead>
              <tr>
                <th>Họ tên</th>
                <th>Lớp</th>
                <th>Điện thoại</th>
                <th className="num">Phí mỗi buổi</th>
                <th className="num">Đã học tháng này</th>
                <th>
                  <span className="sr-only">Thao tác</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((x) => (
                <tr key={x.id} className={x.active ? "" : "is-paused"}>
                  <td className="cell-title">
                    <b>{x.name}</b>
                    {!x.active && <span className="tag">Tạm nghỉ</span>}
                    {x.note && <small>{x.note}</small>}
                  </td>
                  <td data-label="Lớp">{x.className}</td>
                  <td data-label="Điện thoại">
                    {x.phone ? <a href={`tel:${x.phone}`}>{x.phone}</a> : "Chưa có"}
                  </td>
                  <td className="num" data-label="Phí mỗi buổi">
                    {money(x.feePerLesson)}
                  </td>
                  <td className="num" data-label="Đã học tháng này">
                    {feesOf(x, currentMonth()).lessons.length} buổi
                  </td>
                  <td className="cell-actions">
                    <button className="btn btn-small" onClick={() => share(x)}>
                      <Link2 size={15} />
                      Link lịch học
                    </button>
                    <button
                      className="icon-btn"
                      onClick={() => setEditing(x)}
                      aria-label={`Sửa ${x.name}`}
                      title="Sửa"
                    >
                      <Pencil size={17} />
                    </button>
                    <button
                      className="icon-btn icon-danger"
                      onClick={() => remove(x)}
                      aria-label={`Xóa ${x.name}`}
                      title="Xóa"
                    >
                      <Trash2 size={17} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : students.length ? (
          <Empty title="Không tìm thấy học sinh nào">
            <p>Thử tên khác hoặc bỏ lọc theo lớp.</p>
          </Empty>
        ) : (
          <Empty title="Chưa có học sinh nào">
            <button className="btn" onClick={() => setEditing({})}>
              Thêm học sinh đầu tiên
            </button>
          </Empty>
        )}
      </section>

      {editing && (
        <StudentDialog student={editing} onClose={() => setEditing(null)} />
      )}
      {link && <ShareDialog {...link} onClose={() => setLink(null)} />}
    </>
  );
}

function StudentDialog({ student, onClose }) {
  const { classes, notify, refresh, refreshLessons } = useStore();
  const [v, setV] = useState({
    name: "",
    className: "",
    phone: "",
    feePerLesson: 100000,
    note: "",
    comment: "",
    active: true,
    ...student,
  });
  const set = (changes) => setV((prev) => ({ ...prev, ...changes }));
  const isNew = !student.id;

  const save = async () => {
    await api(isNew ? "/students" : `/students/${student.id}`, {
      method: isNew ? "POST" : "PUT",
      body: { ...v, feePerLesson: v.feePerLesson === "" ? 0 : v.feePerLesson },
    });
    onClose();
    notify(isNew ? "Đã thêm học sinh" : "Đã cập nhật học sinh");
    await Promise.all([
      refresh("students", "classes", "schedules"),
      isNew ? null : refreshLessons(),
    ]);
  };

  return (
    <FormDialog
      title={isNew ? "Thêm học sinh" : `Sửa ${student.name}`}
      onClose={onClose}
      onSubmit={save}
      submitLabel={isNew ? "Thêm học sinh" : "Lưu thay đổi"}
    >
      <Field
        label="Họ tên"
        required
        maxLength={200}
        value={v.name}
        onChange={(e) => set({ name: e.target.value })}
      />
      <div className="field-row">
        <SuggestField
          label="Lớp"
          hint="Gõ tên mới để tạo lớp."
          options={classes.map((x) => x.name)}
          required
          maxLength={100}
          placeholder="Ví dụ: 8A"
          value={v.className}
          onChange={(e) => set({ className: e.target.value })}
        />
        <Field label="Học phí mỗi buổi">
          <MoneyInput
            value={v.feePerLesson}
            onChange={(feePerLesson) => set({ feePerLesson })}
          />
        </Field>
      </div>
      {!isNew && v.feePerLesson !== student.feePerLesson && (
        <p className="hint">
          Mức phí mới áp dụng cho các buổi chưa điểm danh. Buổi đã học giữ
          nguyên phí cũ.
        </p>
      )}
      <Field
        label="Số điện thoại"
        type="tel"
        maxLength={50}
        value={v.phone}
        onChange={(e) => set({ phone: e.target.value })}
      />
      <Field
        label="Ghi chú"
        hint="Chỉ giáo viên thấy."
        value={v.note}
        onChange={(e) => set({ note: e.target.value })}
      />
      <Field label="Nhận xét" hint="In trên phiếu học phí gửi phụ huynh.">
        <textarea
          rows={3}
          value={v.comment}
          onChange={(e) => set({ comment: e.target.value })}
        />
      </Field>
      {!isNew && (
        <label className="check">
          <input
            type="checkbox"
            checked={!v.active}
            onChange={(e) => set({ active: !e.target.checked })}
          />
          <span>
            Tạm nghỉ
            <small>
              Gỡ các buổi sắp tới, giữ lại lịch sử học và học phí.
            </small>
          </span>
        </label>
      )}
    </FormDialog>
  );
}

function ShareDialog({ student, url, onClose }) {
  const [copied, setCopied] = useState(false);

  const copy = async (e) => {
    const input = e.currentTarget.parentElement.querySelector("input");

    // navigator.clipboard không có khi mở web bằng http qua mạng LAN.
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      input.select();
      setCopied(document.execCommand("copy"));
    }
  };

  return (
    <Dialog title={`Lịch học của ${student.name}`} onClose={onClose}>
      <div className="dialog-body">
        <p>
          Gửi link này cho phụ huynh. Người mở link chỉ thấy lịch học của{" "}
          {student.name}, không thấy học phí hay học sinh khác.
        </p>
        <div className="copy-row">
          <input
            className="input"
            readOnly
            aria-label="Link lịch học"
            value={url}
            onFocus={(e) => e.target.select()}
          />
          <button className="btn btn-primary" onClick={copy}>
            <Copy size={16} />
            {copied ? "Đã chép" : "Chép link"}
          </button>
        </div>
        <p>
          <a href={url} target="_blank" rel="noreferrer">
            Mở thử link
          </a>
        </p>
      </div>
    </Dialog>
  );
}
