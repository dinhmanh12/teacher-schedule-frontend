import { useState } from "react";
import { FileDown, Trash2 } from "lucide-react";
import { Dialog, Empty, Field, MoneyInput, PageHead } from "../components/ui.jsx";
import { api } from "../lib/api.js";
import {
  byName,
  currentMonth,
  money,
  monthLabel,
  sum,
  toDateString,
  fullDate,
} from "../lib/format.js";
import { useStore } from "../store.jsx";

export default function Fees() {
  const { students, classes, settings, feesOf, notify } = useStore();
  const [month, setMonth] = useState(currentMonth());
  const [scope, setScope] = useState("all");
  const [onlyOwing, setOnlyOwing] = useState(false);
  const [paying, setPaying] = useState(null);
  const [exporting, setExporting] = useState("");

  const inScope = students
    .filter((x) => {
      if (scope.startsWith("c:")) return x.className === scope.slice(2);
      if (scope.startsWith("s:")) return x.id === Number(scope.slice(2));
      return true;
    })
    .sort(byName)
    .map((student) => ({ student, ...feesOf(student, month) }));
  // Học sinh tạm nghỉ chỉ hiện khi tháng đó có học hoặc có đóng tiền.
  const entries = inScope.filter(
    (x) =>
      x.student.active ||
      x.lessons.length ||
      x.payments.length ||
      scope.startsWith("s:")
  );
  const rows = onlyOwing ? entries.filter((x) => x.remaining > 0) : entries;
  const total = sum(rows, (x) => x.total);
  const paid = sum(rows, (x) => x.paid);

  const exportPdf = async (kind) => {
    setExporting(kind);
    try {
      // Phần này chỉ tải khi cần, và đổi tên file sau mỗi lần cập nhật web.
      const pdf = await import("../lib/pdf.js").catch(() => null);
      if (!pdf) {
        notify("Chưa tải được phần xuất PDF. Hãy tải lại trang rồi thử lại.", "error");
        return;
      }
      const options = { entries: rows, month, settings };

      if (kind === "slips") {
        await pdf.saveSlips(options);
      } else {
        await pdf.saveSummary({
          ...options,
          className: scope.startsWith("c:") ? scope.slice(2) : "",
        });
      }
    } catch (e) {
      console.error(e);
      notify("Không tạo được PDF. Vui lòng thử lại.", "error");
    } finally {
      setExporting("");
    }
  };

  const current = paying && inScope.find((x) => x.student.id === paying);

  return (
    <>
      <PageHead
        title="Học phí"
        desc="Tính từ các buổi đã điểm danh Đã học trong tháng."
      >
        <button
          className="btn"
          disabled={!rows.length || !!exporting}
          onClick={() => exportPdf("summary")}
        >
          <FileDown size={17} />
          {exporting === "summary" ? "Đang tạo..." : "Bảng tổng hợp"}
        </button>
        <button
          className="btn btn-primary"
          disabled={!rows.length || !!exporting}
          onClick={() => exportPdf("slips")}
        >
          <FileDown size={17} />
          {exporting === "slips"
            ? "Đang tạo..."
            : rows.length === 1
              ? "Phiếu học phí"
              : `${rows.length} phiếu học phí`}
        </button>
      </PageHead>

      <div className="toolbar">
        <input
          className="input"
          type="month"
          aria-label="Tháng"
          value={month}
          onChange={(e) => e.target.value && setMonth(e.target.value)}
        />
        <select
          className="input"
          aria-label="Đối tượng"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
        >
          <option value="all">Tất cả học sinh</option>
          <optgroup label="Theo lớp">
            {classes.map((x) => (
              <option key={x.id} value={`c:${x.name}`}>
                Lớp {x.name}
              </option>
            ))}
          </optgroup>
          <optgroup label="Một học sinh">
            {students.map((x) => (
              <option key={x.id} value={`s:${x.id}`}>
                {x.name} · {x.className}
              </option>
            ))}
          </optgroup>
        </select>
        <label className="check check-inline">
          <input
            type="checkbox"
            checked={onlyOwing}
            onChange={(e) => setOnlyOwing(e.target.checked)}
          />
          <span>Chỉ hiện em còn thiếu</span>
        </label>
      </div>

      <dl className="figures">
        <div>
          <dt>Số buổi đã học</dt>
          <dd>{sum(rows, (x) => x.lessons.length)}</dd>
        </div>
        <div>
          <dt>Tổng học phí</dt>
          <dd>{money(total)}</dd>
        </div>
        <div>
          <dt>Đã thu</dt>
          <dd>{money(paid)}</dd>
        </div>
        <div>
          <dt>Còn thiếu</dt>
          <dd className={rows.some((x) => x.remaining > 0) ? "debt" : ""}>
            {money(sum(rows, (x) => Math.max(0, x.remaining)))}
          </dd>
        </div>
      </dl>

      <section className="panel">
        {rows.length ? (
          <table className="table">
            <thead>
              <tr>
                <th>Học sinh</th>
                <th className="num">Phí mỗi buổi</th>
                <th className="num">Số buổi</th>
                <th className="num">Học phí</th>
                <th className="num">Đã thu</th>
                <th className="num">Còn thiếu</th>
                <th>
                  <span className="sr-only">Thu tiền</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.student.id}>
                  <td className="cell-title">
                    <b>{x.student.name}</b>
                    <small>Lớp {x.student.className}</small>
                  </td>
                  <td className="num" data-label="Phí mỗi buổi">
                    {money(x.student.feePerLesson)}
                  </td>
                  <td className="num" data-label="Số buổi">
                    {x.lessons.length}
                  </td>
                  <td className="num" data-label="Học phí">
                    {money(x.total)}
                  </td>
                  <td className="num" data-label="Đã thu">
                    {money(x.paid)}
                  </td>
                  <td className="num" data-label="Còn thiếu">
                    <Remaining entry={x} />
                  </td>
                  <td className="cell-actions">
                    <button
                      className="btn btn-small"
                      onClick={() => setPaying(x.student.id)}
                    >
                      {x.payments.length && x.remaining <= 0
                        ? "Xem khoản thu"
                        : "Thu tiền"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty
            title={
              onlyOwing && entries.length
                ? "Không có học sinh nào còn thiếu trong tháng này"
                : "Không có học sinh phù hợp"
            }
          />
        )}
      </section>

      {current && (
        <PaymentDialog
          entry={current}
          month={month}
          onClose={() => setPaying(null)}
        />
      )}
    </>
  );
}

function Remaining({ entry }) {
  if (entry.remaining > 0) {
    return <strong className="debt">{money(entry.remaining)}</strong>;
  }
  if (entry.remaining < 0) {
    return <span className="paid">Dư {money(-entry.remaining)}</span>;
  }
  return entry.total ? <span className="paid">Đã đủ</span> : money(0);
}

function PaymentDialog({ entry, month, onClose }) {
  const { ask, notify, refresh } = useStore();
  const { student, payments, total, paid, remaining } = entry;
  // Chưa gõ gì thì luôn gợi ý đúng số còn thiếu, kể cả sau khi sửa khoản cũ.
  const [typed, setAmount] = useState(null);
  const amount = typed ?? (remaining > 0 ? remaining : "");
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async (work, message) => {
    if (busy) return false;
    setBusy(true);
    try {
      await work();
      await refresh("payments");
      notify(message);
      return true;
    } catch (e) {
      notify(e.message, "error");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const collect = async (e) => {
    e.preventDefault();
    const done = await run(
      () =>
        api("/payments", {
          method: "POST",
          body: { studentId: student.id, month, amount, note },
        }),
      `Đã thu ${money(amount)} của ${student.name}`
    );
    if (done) onClose();
  };

  const remove = async (payment) => {
    const yes = await ask({
      title: "Xóa khoản thu này?",
      body: `${money(payment.amount)} của ${student.name}, tháng ${monthLabel(month)}.`,
      confirm: "Xóa khoản thu",
    });
    if (yes) {
      await run(
        () => api(`/payments/${payment.id}`, { method: "DELETE" }),
        "Đã xóa khoản thu"
      );
    }
  };

  const saveEdit = async () => {
    if (!editing.amount) return;
    const done = await run(
      () =>
        api(`/payments/${editing.id}`, {
          method: "PUT",
          body: { amount: editing.amount },
        }),
      "Đã sửa khoản thu"
    );
    if (done) setEditing(null);
  };

  return (
    <Dialog
      title={`${student.name}, tháng ${monthLabel(month)}`}
      onClose={onClose}
    >
      <form onSubmit={collect}>
        <div className="dialog-body">
          <dl className="figures figures-small">
            <div>
              <dt>Học phí</dt>
              <dd>{money(total)}</dd>
            </div>
            <div>
              <dt>Đã thu</dt>
              <dd>{money(paid)}</dd>
            </div>
            <div>
              <dt>Còn thiếu</dt>
              <dd>
                <Remaining entry={entry} />
              </dd>
            </div>
          </dl>

          {payments.length > 0 && (
            <ul className="rows rows-boxed">
              {payments.map((x) => (
                <li key={x.id}>
                  {editing?.id === x.id ? (
                    <>
                      <MoneyInput
                        aria-label="Số tiền"
                        value={editing.amount}
                        onChange={(value) =>
                          setEditing({ ...editing, amount: value })
                        }
                        onKeyDown={(e) => {
                          // Enter là lưu khoản đang sửa, không phải thu thêm.
                          if (e.key !== "Enter") return;
                          e.preventDefault();
                          saveEdit();
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-small btn-primary"
                        disabled={busy || !editing.amount}
                        onClick={saveEdit}
                      >
                        Lưu
                      </button>
                      <button
                        type="button"
                        className="btn btn-small"
                        onClick={() => setEditing(null)}
                      >
                        Hủy
                      </button>
                    </>
                  ) : (
                    <>
                      <div>
                        <b>{money(x.amount)}</b>
                        <span>
                          {fullDate(toDateString(new Date(x.paidAt)))}
                          {x.note && ` · ${x.note}`}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-small"
                        onClick={() =>
                          setEditing({ id: x.id, amount: x.amount })
                        }
                      >
                        Sửa
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-danger"
                        onClick={() => remove(x)}
                        aria-label={`Xóa khoản thu ${money(x.amount)}`}
                      >
                        <Trash2 size={17} />
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}

          <Field label="Thu thêm">
            <MoneyInput value={amount} onChange={setAmount} />
          </Field>
          <Field
            label="Ghi chú"
            placeholder="Ví dụ: chuyển khoản"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        <div className="dialog-foot">
          <button type="button" className="btn" onClick={onClose}>
            Đóng
          </button>
          <button className="btn btn-primary" disabled={busy || !amount}>
            {amount ? `Thu ${money(amount)}` : "Thu tiền"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
