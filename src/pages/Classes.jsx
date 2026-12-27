import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Empty, Field, FormDialog, PageHead } from "../components/ui.jsx";
import { api } from "../lib/api.js";
import { byName } from "../lib/format.js";
import { useStore } from "../store.jsx";

export default function Classes() {
  const { classes, students, ask, notify, refresh } = useStore();
  const [editing, setEditing] = useState(null);

  const remove = async (item) => {
    const yes = await ask({
      title: `Xóa lớp ${item.name}?`,
      body: "Lớp này không có học sinh nào.",
      confirm: "Xóa lớp",
    });
    if (!yes) return;

    try {
      await api(`/classes/${item.id}`, { method: "DELETE" });
      await refresh("classes");
      notify("Đã xóa lớp");
    } catch (e) {
      notify(e.message, "error");
    }
  };

  return (
    <>
      <PageHead title="Lớp học" desc="Nhóm học sinh để xếp lịch và thu học phí theo lớp.">
        <button className="btn btn-primary" onClick={() => setEditing({})}>
          <Plus size={17} />
          Thêm lớp
        </button>
      </PageHead>

      {classes.length ? (
        <div className="class-grid">
          {classes.map((item) => {
            const members = students
              .filter((x) => x.className === item.name)
              .sort(byName);

            return (
              <section className="panel class-card" key={item.id}>
                <div className="panel-head">
                  <h2>Lớp {item.name}</h2>
                  <span>{members.length} học sinh</span>
                </div>
                <p>
                  {members.length
                    ? members.map((x) => x.name).join(", ")
                    : "Chưa có học sinh."}
                </p>
                <div className="class-actions">
                  <button
                    className="btn btn-small"
                    onClick={() => setEditing(item)}
                  >
                    <Pencil size={15} />
                    Đổi tên
                  </button>
                  {members.length === 0 && (
                    <button
                      className="btn btn-small btn-quiet-danger"
                      onClick={() => remove(item)}
                    >
                      <Trash2 size={15} />
                      Xóa
                    </button>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <section className="panel">
          <Empty title="Chưa có lớp nào">
            <button className="btn" onClick={() => setEditing({})}>
              Thêm lớp đầu tiên
            </button>
          </Empty>
        </section>
      )}

      {editing && (
        <ClassDialog item={editing} onClose={() => setEditing(null)} />
      )}
    </>
  );
}

function ClassDialog({ item, onClose }) {
  const { notify, refresh, refreshLessons } = useStore();
  const [name, setName] = useState(item.name || "");

  const save = async () => {
    await api(item.id ? `/classes/${item.id}` : "/classes", {
      method: item.id ? "PUT" : "POST",
      body: { name },
    });
    onClose();
    notify(item.id ? "Đã đổi tên lớp" : "Đã thêm lớp");
    await Promise.all([
      refresh("classes", "students", "schedules"),
      item.id ? refreshLessons() : null,
    ]);
  };

  return (
    <FormDialog
      title={item.id ? `Đổi tên lớp ${item.name}` : "Thêm lớp"}
      onClose={onClose}
      onSubmit={save}
      submitLabel={item.id ? "Đổi tên" : "Thêm lớp"}
    >
      <Field
        label="Tên lớp"
        required
        maxLength={100}
        placeholder="Ví dụ: 8C"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
    </FormDialog>
  );
}
