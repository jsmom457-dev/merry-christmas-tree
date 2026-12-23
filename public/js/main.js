import { initCapsule } from "./capsule-client.js?v=14";
const controller = new AbortController();
initCapsule(controller.signal).catch(error => {
  console.error(error);
  const toast = document.getElementById("toast");
  toast.textContent = "앱을 불러오지 못했어요. 새로고침해 주세요.";
  toast.classList.add("on");
});
