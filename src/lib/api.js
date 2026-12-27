const BASE = import.meta.env.VITE_API_URL || "/api";
const TOKEN_KEY = "teacher_token";

let onUnauthorized = () => {};

export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

export const setToken = (token) =>
  token
    ? localStorage.setItem(TOKEN_KEY, token)
    : localStorage.removeItem(TOKEN_KEY);

export async function api(path, { method = "GET", body } = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  let response;

  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error("Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.");
  }

  const data = await response.json().catch(() => null);

  if (response.status === 401 && path !== "/login") onUnauthorized();

  if (!response.ok || data === null) {
    throw Object.assign(
      new Error(
        data?.message || "Máy chủ chưa phản hồi. Vui lòng thử lại sau ít phút."
      ),
      { status: response.status }
    );
  }

  return data;
}
