const BASE = import.meta.env.VITE_API_URL || "/api";
const TOKEN_KEY = "teacher_token";

/*
 * Máy chủ miễn phí ngủ khi lâu không ai dùng và mất khoảng một phút để bật
 * lại. Trong lúc đó yêu cầu có thể bị từ chối: cứ thử lại, chưa phải lỗi.
 */
const RETRY_EVERY = 3000;
const RETRY_FOR = 3 * 60 * 1000;
const MAY_SLEEP_AFTER = 10 * 60 * 1000;
const SLOW_AFTER = 4000;

let onUnauthorized = () => {};
let lastReply = 0;

export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

export const setToken = (token) =>
  token
    ? localStorage.setItem(TOKEN_KEY, token)
    : localStorage.removeItem(TOKEN_KEY);

/* ---------- Có yêu cầu nào đang phải chờ lâu không (cho WaitingBar) ---------- */

let slowRequests = 0;
const listeners = new Set();

const changeSlow = (amount) => {
  slowRequests += amount;
  listeners.forEach((listener) => listener());
};

export const isWaiting = () => slowRequests > 0;

export function onWaitingChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/* -------------------------------- Gửi yêu cầu ------------------------------- */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* Trả về null khi máy chủ chưa sẵn sàng: mất kết nối hoặc trang chờ của Render */
async function send(path, options) {
  try {
    const response = await fetch(`${BASE}${path}`, options);
    const data = await response.json().catch(() => null);

    if (data === null || [502, 503, 504].includes(response.status)) return null;

    lastReply = Date.now();
    return { response, data };
  } catch {
    return null;
  }
}

async function sendUntilReady(path, options) {
  const until = Date.now() + RETRY_FOR;

  for (;;) {
    const reply = await send(path, options);
    if (reply || navigator.onLine === false || Date.now() > until) return reply;
    await sleep(RETRY_EVERY);
  }
}

async function request(path, options) {
  // Đọc dữ liệu và đăng nhập gửi lại bao nhiêu lần cũng được.
  if (!options.method || options.method === "GET" || path === "/login") {
    return sendUntilReady(path, options);
  }

  // Ghi dữ liệu chỉ gửi một lần, để không thu tiền hay thêm buổi hai lần.
  // Máy chủ có thể đang ngủ thì đánh thức nó trước.
  if (Date.now() - lastReply > MAY_SLEEP_AFTER) {
    if (!(await sendUntilReady("/auth", {}))) return null;
  }
  return send(path, options);
}

export async function api(path, { method = "GET", body } = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  let slow = false;
  const timer = setTimeout(() => {
    slow = true;
    changeSlow(1);
  }, SLOW_AFTER);

  let reply;
  try {
    reply = await request(path, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body && JSON.stringify(body),
    });
  } finally {
    clearTimeout(timer);
    if (slow) changeSlow(-1);
  }

  if (!reply) {
    throw new Error(
      navigator.onLine === false
        ? "Thiết bị đang mất mạng. Hãy kiểm tra mạng rồi thử lại."
        : "Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại."
    );
  }

  const { response, data } = reply;

  if (response.status === 401 && path !== "/login") onUnauthorized();

  if (!response.ok) {
    throw Object.assign(
      new Error(data.message || "Máy chủ gặp lỗi. Vui lòng thử lại."),
      { status: response.status }
    );
  }

  return data;
}
