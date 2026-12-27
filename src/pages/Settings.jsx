import { useState } from "react";
import { LogOut, Pencil, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { Empty, Field, FormDialog, PageHead } from "../components/ui.jsx";
import { api } from "../lib/api.js";
import { useStore } from "../store.jsx";

const MAX_QR_SIDE = 800;

/*
 * Thu nhỏ ảnh QR và chuyển sang PNG: ảnh chụp màn hình nặng vài MB vẫn dùng
 * được, và mọi định dạng đều in được lên PDF.
 */
async function readQrImage(file) {
  const url = URL.createObjectURL(file);

  try {
    const image = new Image();
    image.src = url;
    await image.decode();

    const scale = Math.min(
      1,
      MAX_QR_SIDE / Math.max(image.naturalWidth, image.naturalHeight)
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);

    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    return canvas.toDataURL("image/png");
  } catch {
    throw new Error("Không đọc được ảnh này. Hãy chọn ảnh PNG, JPG hoặc WEBP.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function Settings({ auth, onLogout }) {
  const { settings, slots, ask, notify, refresh, refreshLessons } = useStore();
  const [v, setV] = useState(settings);
  const [busy, setBusy] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const set = (changes) => setV((prev) => ({ ...prev, ...changes }));
  const dirty = Object.keys(v).some((key) => v[key] !== settings[key]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const saved = await api("/settings", { method: "PUT", body: v });
      await refresh("settings");
      setV(saved);
      notify("Đã lưu cài đặt");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const pickQr = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      set({ qrCode: await readQrImage(file) });
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const removeSlot = async (slot) => {
    const yes = await ask({
      title: `Xóa khung giờ ${slot.name}?`,
      body: "Các buổi học đã xếp vào giờ này vẫn được giữ nguyên.",
      confirm: "Xóa khung giờ",
    });
    if (!yes) return;

    try {
      await api(`/time-slots/${slot.id}`, { method: "DELETE" });
      await refresh("slots");
      notify("Đã xóa khung giờ");
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const input = (key, label, props = {}) => (
    <Field
      label={label}
      value={v[key] || ""}
      onChange={(e) => set({ [key]: e.target.value })}
      {...props}
    />
  );

  return (
    <>
      <PageHead title="Cài đặt">
        {auth.required && (
          <button className="btn" onClick={onLogout}>
            <LogOut size={17} />
            Đăng xuất
          </button>
        )}
      </PageHead>

      {!auth.required && (
        <div className="notice notice-warn">
          <ShieldAlert size={20} />
          <span>
            <b>Trang quản lý chưa có mật khẩu.</b> Ai biết địa chỉ web đều xem
            và sửa được dữ liệu học sinh. Đặt biến môi trường{" "}
            <code>ADMIN_PASSWORD</code> cho backend rồi khởi động lại để bật
            đăng nhập. Link gửi phụ huynh không bị ảnh hưởng.
          </span>
        </div>
      )}

      <div className="settings">
        <form className="panel" onSubmit={save}>
          <div className="panel-head">
            <h2>Giáo viên và chuyển khoản</h2>
          </div>
          <div className="panel-body">
            <div className="field-row">
              {input("teacherName", "Tên giáo viên")}
              {input("teacherPhone", "Số điện thoại", { type: "tel" })}
            </div>
            <div className="field-row">
              {input("bankName", "Ngân hàng")}
              {input("bankAccount", "Số tài khoản", { inputMode: "numeric" })}
            </div>
            {input("bankOwner", "Chủ tài khoản")}
            <div className="field">
              <span>Ảnh QR chuyển khoản</span>
              <div className="qr">
                {v.qrCode ? (
                  <img src={v.qrCode} alt="QR chuyển khoản" />
                ) : (
                  <div className="qr-empty">Chưa có ảnh</div>
                )}
                <div>
                  <label className="btn">
                    {v.qrCode ? "Đổi ảnh khác" : "Chọn ảnh"}
                    <input
                      type="file"
                      className="sr-only"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={pickQr}
                    />
                  </label>
                  {v.qrCode && (
                    <button
                      type="button"
                      className="btn btn-quiet-danger"
                      onClick={() => set({ qrCode: "" })}
                    >
                      Bỏ ảnh
                    </button>
                  )}
                  <small>In trên phiếu học phí gửi phụ huynh.</small>
                </div>
              </div>
            </div>
            <Field label="Lưu ý cho phụ huynh" hint="In ở cuối phiếu học phí.">
              <textarea
                rows={4}
                value={v.parentNote || ""}
                onChange={(e) => set({ parentNote: e.target.value })}
              />
            </Field>
          </div>
          <div className="panel-foot">
            {dirty && <span>Có thay đổi chưa lưu</span>}
            <button className="btn btn-primary" disabled={busy || !dirty}>
              {busy ? "Đang lưu..." : "Lưu cài đặt"}
            </button>
          </div>
        </form>

        <section className="panel">
          <div className="panel-head">
            <h2>Khung giờ học</h2>
            <button
              className="btn btn-small"
              onClick={() =>
                setEditingSlot({ name: "", startTime: "", endTime: "" })
              }
            >
              <Plus size={16} />
              Thêm
            </button>
          </div>
          {slots.length ? (
            <ul className="rows">
              {slots.map((x) => (
                <li key={x.id}>
                  <div>
                    <b>
                      {x.startTime} - {x.endTime}
                    </b>
                    <span>{x.name}</span>
                  </div>
                  <button
                    className="icon-btn"
                    onClick={() => setEditingSlot(x)}
                    aria-label={`Sửa ${x.name}`}
                  >
                    <Pencil size={17} />
                  </button>
                  <button
                    className="icon-btn icon-danger"
                    onClick={() => removeSlot(x)}
                    aria-label={`Xóa ${x.name}`}
                  >
                    <Trash2 size={17} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Chưa có khung giờ" />
          )}
        </section>
      </div>

      {editingSlot && (
        <SlotDialog
          slot={editingSlot}
          onClose={() => setEditingSlot(null)}
          onSaved={() =>
            Promise.all([refresh("slots", "schedules"), refreshLessons()])
          }
        />
      )}
    </>
  );
}

function SlotDialog({ slot, onClose, onSaved }) {
  const { notify } = useStore();
  const [v, setV] = useState(slot);
  const set = (changes) => setV((prev) => ({ ...prev, ...changes }));
  const isNew = !slot.id;

  const save = async () => {
    await api(isNew ? "/time-slots" : `/time-slots/${slot.id}`, {
      method: isNew ? "POST" : "PUT",
      body: v,
    });
    onClose();
    notify(isNew ? "Đã thêm khung giờ" : "Đã cập nhật khung giờ");
    await onSaved();
  };

  return (
    <FormDialog
      title={isNew ? "Thêm khung giờ" : `Sửa ${slot.name}`}
      onClose={onClose}
      onSubmit={save}
      submitLabel={isNew ? "Thêm khung giờ" : "Lưu thay đổi"}
    >
      <Field
        label="Tên"
        required
        maxLength={100}
        placeholder="Ví dụ: Ca tối"
        value={v.name}
        onChange={(e) => set({ name: e.target.value })}
      />
      <div className="field-row">
        <Field
          label="Bắt đầu"
          type="time"
          required
          value={v.startTime}
          onChange={(e) => set({ startTime: e.target.value })}
        />
        <Field
          label="Kết thúc"
          type="time"
          required
          value={v.endTime}
          onChange={(e) => set({ endTime: e.target.value })}
        />
      </div>
      {!isNew && (
        <p className="hint">
          Đổi giờ sẽ đổi theo lịch cố định và các buổi sắp tới đang dùng khung
          giờ này.
        </p>
      )}
    </FormDialog>
  );
}
