import { useEffect, useState, useSyncExternalStore } from "react";
import { isWaiting, onWaitingChange } from "../lib/api.js";
import { Logo } from "./Logo.jsx";

/* Cả trang chờ dữ liệu. Máy chủ đang khởi động là chuyện bình thường. */
export function LoadingScreen({ title = "Đang tải dữ liệu..." }) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <main className="center" role="status">
      <Logo />
      <h1>{title}</h1>
      <div className="progress" />
      <p className="loading-note">
        {slow &&
          "Máy chủ đang khởi động, thường mất khoảng một phút. Bạn cứ để trang mở, dữ liệu sẽ tự hiện ra."}
      </p>
    </main>
  );
}

/* Đang dùng trang mà máy chủ trả lời chậm: báo nhẹ, không che trang */
export function WaitingBar() {
  const waiting = useSyncExternalStore(onWaitingChange, isWaiting);

  if (!waiting) return null;

  return (
    <div className="waiting-bar" role="status">
      <div className="progress" />
      Đang tải dữ liệu, vui lòng chờ...
    </div>
  );
}
