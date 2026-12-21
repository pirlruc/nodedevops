// build 1
const count = document.querySelector("#count");
const add = (step) => {
  count.value = String(Math.max(0, Number(count.value) + step));
};
document.querySelector("#up").addEventListener("click", () => add(1));
document.querySelector("#down").addEventListener("click", () => add(-1));

navigator.serviceWorker.register("/sw.js");
fetch("/api/greeting")
  .then((response) => response.json())
  .catch(() => ({ greeting: "No connection" }))
  .then(({ greeting }) => {
    document.querySelector("#greeting").textContent = greeting;
  });
