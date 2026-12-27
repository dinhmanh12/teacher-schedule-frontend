/*
 * Phiếu học phí và bảng tổng hợp. Chỉ được tải khi bấm xuất PDF.
 */
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { dayName, fullDate, money, monthLabel, sum } from "./format.js";

const BRAND = [35, 64, 217];
const INK = [18, 22, 58];
const MUTED = [90, 96, 125];
const LINE = [220, 224, 238];
const RED = [201, 44, 26];
const MARGIN = 15;
const QR_BOX = 42;

let fontCache;

async function loadFont(name) {
  const response = await fetch(`${import.meta.env.BASE_URL}fonts/${name}`);
  if (!response.ok) throw new Error(`Không tải được font ${name}`);

  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

async function createDocument(orientation) {
  fontCache ||= Promise.all([
    loadFont("NotoSans-Regular.ttf"),
    loadFont("NotoSans-Bold.ttf"),
  ]).catch((error) => {
    fontCache = null;
    throw error;
  });

  const [regular, bold] = await fontCache;
  const doc = new jsPDF({ orientation, unit: "mm", format: "a4" });

  doc.addFileToVFS("NotoSans-Regular.ttf", regular);
  doc.addFont("NotoSans-Regular.ttf", "NotoSans", "normal");
  doc.addFileToVFS("NotoSans-Bold.ttf", bold);
  doc.addFont("NotoSans-Bold.ttf", "NotoSans", "bold");

  return doc;
}

function write(doc, text, x, y, options = {}) {
  const { size = 10, bold = false, color = INK, align = "left" } = options;

  doc.setFont("NotoSans", bold ? "bold" : "normal");
  doc.setFontSize(size);
  doc.setTextColor(...color);
  doc.text(text, x, y, { align });
}

const tableStyles = {
  theme: "plain",
  styles: {
    font: "NotoSans",
    fontSize: 9,
    textColor: INK,
    cellPadding: { top: 2, bottom: 2, left: 2.5, right: 2.5 },
    lineColor: LINE,
    lineWidth: { bottom: 0.2 },
    valign: "middle",
  },
  headStyles: {
    fontStyle: "bold",
    textColor: 255,
    fillColor: BRAND,
    lineWidth: 0,
  },
  footStyles: { fontStyle: "bold", fillColor: [236, 239, 254] },
};

function ensureRoom(doc, y, height) {
  if (y + height <= doc.internal.pageSize.getHeight() - MARGIN) return y;
  doc.addPage();
  return MARGIN + 5;
}

/* Thông tin chuyển khoản, QR giữ đúng tỉ lệ ảnh gốc, và lưu ý phụ huynh */
function writeBankInfo(doc, y, settings) {
  const width = doc.internal.pageSize.getWidth();
  const right = width - MARGIN;
  const textWidth =
    right - MARGIN - (settings.qrCode ? QR_BOX + 10 : 0);
  const lines = [
    ["Ngân hàng", settings.bankName],
    ["Số tài khoản", settings.bankAccount],
    ["Chủ tài khoản", settings.bankOwner],
  ].filter(([, value]) => value);

  doc.setFont("NotoSans", "normal");
  doc.setFontSize(9.5);
  const note = settings.parentNote?.trim()
    ? doc.splitTextToSize(settings.parentNote.trim(), textWidth)
    : [];

  if (!lines.length && !settings.qrCode && !note.length) return;

  const textHeight = 8 + lines.length * 6 + (note.length ? 3 + note.length * 5 : 0);
  let top = ensureRoom(
    doc,
    y,
    Math.max(Math.min(textHeight, 120), settings.qrCode ? QR_BOX : 0)
  );

  if (settings.qrCode) {
    const image = doc.getImageProperties(settings.qrCode);
    const scale = QR_BOX / Math.max(image.width, image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    doc.addImage(settings.qrCode, right - w, top - 4, w, h);
  }

  if (lines.length) {
    write(doc, "Thông tin chuyển khoản", MARGIN, top, { size: 11, bold: true });
    top += 7;
    for (const [label, value] of lines) {
      write(doc, label, MARGIN, top, { color: MUTED });
      write(doc, value, MARGIN + 32, top, { bold: true });
      top += 6;
    }
    top += 3;
  }

  for (const line of note) {
    top = ensureRoom(doc, top, 5);
    write(doc, line, MARGIN, top, { size: 9.5 });
    top += 5;
  }
}

function writeSlip(doc, entry, month, settings) {
  const { student, lessons, total, paid, remaining } = entry;
  const right = doc.internal.pageSize.getWidth() - MARGIN;

  write(doc, "Phiếu học phí", MARGIN, 22, { size: 20, bold: true, color: BRAND });
  write(doc, `Tháng ${monthLabel(month)}`, right, 22, {
    size: 13,
    bold: true,
    align: "right",
  });
  if (settings.teacherName) {
    write(
      doc,
      [`Giáo viên ${settings.teacherName}`, settings.teacherPhone]
        .filter(Boolean)
        .join(" · "),
      MARGIN,
      29,
      { color: MUTED }
    );
  }

  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, 34, right, 34);

  write(doc, student.name, MARGIN, 43, { size: 14, bold: true });
  write(doc, `Lớp ${student.className}`, MARGIN, 49, { color: MUTED });
  write(doc, `${lessons.length} buổi đã học`, right, 43, {
    size: 12,
    bold: true,
    align: "right",
  });

  let y = 56;
  const comment = student.comment?.trim();

  if (comment) {
    write(doc, "Nhận xét", MARGIN, y, { bold: true });
    const lines = doc.splitTextToSize(comment, right - MARGIN);
    y += 5.5;
    for (const line of lines) {
      y = ensureRoom(doc, y, 5);
      write(doc, line, MARGIN, y);
      y += 5;
    }
    y += 2;
  }

  autoTable(doc, {
    ...tableStyles,
    startY: y,
    margin: MARGIN,
    head: [["STT", "Ngày", "Thứ", "Giờ", "Môn", "Học phí"]],
    body: lessons.length
      ? lessons.map((x, i) => [
          i + 1,
          fullDate(x.lessonDate),
          dayName(x.lessonDate),
          x.time || "",
          x.subject || "",
          money(x.fee),
        ])
      : [
          [
            {
              content: "Chưa có buổi học nào trong tháng này.",
              colSpan: 6,
              styles: { halign: "center", textColor: MUTED },
            },
          ],
        ],
    columnStyles: { 0: { cellWidth: 12 }, 5: { halign: "right" } },
    didParseCell: ({ section, column, cell }) => {
      if (section === "head" && column.index === 5) {
        cell.styles.halign = "right";
      }
    },
  });

  const totals = [["Tổng học phí", money(total), INK]];
  if (paid > 0) {
    totals.push(["Đã thu", money(paid), INK]);
    totals.push(
      remaining >= 0
        ? ["Còn thiếu", money(remaining), remaining > 0 ? RED : BRAND]
        : ["Còn dư", money(-remaining), BRAND]
    );
  }

  y = ensureRoom(doc, doc.lastAutoTable.finalY + 10, totals.length * 7);
  totals.forEach(([label, value, color], i) => {
    const last = i === totals.length - 1;
    write(doc, label, right - 45, y, { align: "right", color: MUTED, size: 11 });
    write(doc, value, right, y, {
      align: "right",
      bold: true,
      color,
      size: last ? 14 : 11,
    });
    y += 7;
  });

  writeBankInfo(doc, y + 8, settings);
}

const slug = (value) => value.trim().replace(/[\\/:*?"<>|\s]+/g, "-");

/* Mỗi học sinh bắt đầu ở một trang riêng */
export async function saveSlips({ entries, month, settings }) {
  const doc = await createDocument("portrait");

  entries.forEach((entry, i) => {
    if (i > 0) doc.addPage();
    writeSlip(doc, entry, month, settings);
  });

  doc.save(
    entries.length === 1
      ? `hoc-phi-${month}-${slug(entries[0].student.name)}.pdf`
      : `phieu-hoc-phi-${month}.pdf`
  );
}

export async function saveSummary({ entries, month, settings, className }) {
  const doc = await createDocument("landscape");
  const right = doc.internal.pageSize.getWidth() - MARGIN;

  write(
    doc,
    className ? `Tổng hợp học phí lớp ${className}` : "Tổng hợp học phí",
    MARGIN,
    20,
    { size: 18, bold: true, color: BRAND }
  );
  write(doc, `Tháng ${monthLabel(month)}`, right, 20, {
    size: 13,
    bold: true,
    align: "right",
  });
  write(doc, `${entries.length} học sinh`, MARGIN, 27, { color: MUTED });

  const numeric = [3, 4, 5, 6, 7];

  autoTable(doc, {
    ...tableStyles,
    startY: 32,
    margin: MARGIN,
    showFoot: "lastPage",
    head: [
      [
        "STT",
        "Học sinh",
        "Lớp",
        "Phí mỗi buổi",
        "Số buổi",
        "Học phí",
        "Đã thu",
        "Còn thiếu",
        "Nhận xét",
      ],
    ],
    body: entries.map((x, i) => [
      i + 1,
      x.student.name,
      x.student.className,
      money(x.student.feePerLesson),
      x.lessons.length,
      money(x.total),
      money(x.paid),
      x.remaining < 0 ? `Dư ${money(-x.remaining)}` : money(x.remaining),
      x.student.comment || "",
    ]),
    foot: [
      [
        "",
        "Tổng cộng",
        "",
        "",
        sum(entries, (x) => x.lessons.length),
        money(sum(entries, (x) => x.total)),
        money(sum(entries, (x) => x.paid)),
        money(sum(entries, (x) => Math.max(0, x.remaining))),
        "",
      ],
    ],
    columnStyles: {
      0: { cellWidth: 12 },
      1: { cellWidth: 45 },
      2: { cellWidth: 20 },
      8: { cellWidth: 60 },
    },
    didParseCell: ({ column, cell }) => {
      if (numeric.includes(column.index)) cell.styles.halign = "right";
    },
  });

  writeBankInfo(doc, doc.lastAutoTable.finalY + 12, settings);

  doc.save(
    `tong-hop-hoc-phi-${month}${className ? `-lop-${slug(className)}` : ""}.pdf`
  );
}
