export const DAYS = [
  "Thứ 2",
  "Thứ 3",
  "Thứ 4",
  "Thứ 5",
  "Thứ 6",
  "Thứ 7",
  "Chủ nhật",
];

const numberFormat = new Intl.NumberFormat("vi-VN");

export const number = (value) => numberFormat.format(Number(value) || 0);
export const money = (value) => `${number(value)}đ`;

/* ---------- Ngày: luôn là chuỗi "YYYY-MM-DD" theo giờ của máy ---------- */

const pad = (value) => String(value).padStart(2, "0");

export const toDateString = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// Giữa trưa để cộng trừ ngày không bao giờ lệch.
export const toDate = (value) => new Date(`${value}T12:00:00`);

export const today = () => toDateString(new Date());
export const currentMonth = () => today().slice(0, 7);

export function addDays(value, amount) {
  const date = toDate(value);
  date.setDate(date.getDate() + amount);
  return toDateString(date);
}

export const dayIndex = (value) => (toDate(value).getDay() + 6) % 7;
export const dayName = (value) => DAYS[dayIndex(value)];
export const mondayOf = (value) => addDays(value, -dayIndex(value));
export const weekOf = (monday) => DAYS.map((_, i) => addDays(monday, i));

export const shortDate = (value) =>
  `${value.slice(8, 10)}/${value.slice(5, 7)}`;
export const fullDate = (value) => value.split("-").reverse().join("/");
export const monthLabel = (month) => `${month.slice(5, 7)}/${month.slice(0, 4)}`;

export function monthRange(month) {
  const [year, index] = month.split("-").map(Number);
  return {
    from: `${month}-01`,
    to: `${month}-${pad(new Date(year, index, 0).getDate())}`,
  };
}

export function addMonths(month, amount) {
  const [year, index] = month.split("-").map(Number);
  return toDateString(new Date(year, index - 1 + amount, 1, 12)).slice(0, 7);
}

export function monthsBetween(from, to) {
  const months = [];
  let [year, month] = from.split("-").map(Number);

  while (`${year}-${pad(month)}` <= to.slice(0, 7)) {
    months.push(`${year}-${pad(month)}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  return months;
}

/* --------------------------------- Khác --------------------------------- */

export const slotTime = (slot) => `${slot.startTime} - ${slot.endTime}`;

// Bỏ dấu để gõ "nguyen" vẫn tìm thấy "Nguyễn".
export const searchable = (value) =>
  String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("đ", "d");

export const byName = (a, b) => a.name.localeCompare(b.name, "vi");

// Các môn phổ biến có màu riêng để không trùng nhau trong bảng tuần.
const SUBJECT_TONES = [
  /^(vat )?ly\b/,
  /^(tieng )?anh\b/,
  /^(ngu )?van\b|^tieng viet\b/,
  /^toan\b/,
  /^hoa\b/,
  /^sinh\b|^khoa hoc\b/,
  /^(lich )?su\b|^dia\b/,
];

// Cùng một môn luôn có cùng một màu, ở mọi trang và mọi máy.
export function subjectTone(subject) {
  const name = searchable(subject).trim();
  const known = SUBJECT_TONES.findIndex((pattern) => pattern.test(name));
  if (known >= 0) return `tone-${known}`;

  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.codePointAt(0)) % 9973;
  return `tone-${hash % SUBJECT_TONES.length}`;
}

export const sum = (items, pick) =>
  items.reduce((total, item) => total + Number(pick(item) || 0), 0);
