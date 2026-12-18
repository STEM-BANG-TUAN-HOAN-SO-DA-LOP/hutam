const STORAGE_KEY = "soil_cal_v1";

const state = {
  simulating: true,
  rawAdc: 2200,
  samples: [],
  chart: null,
  config: {
    dryAdc: 3100,
    wetAdc: 1350,
    windowSize: 10
  }
};

function loadConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved) state.config = { ...state.config, ...saved };
  } catch (_) {}
  document.getElementById("dryAdc").value = state.config.dryAdc;
  document.getElementById("wetAdc").value = state.config.wetAdc;
  document.getElementById("windowSize").value = String(state.config.windowSize);
}

function adcToMoisture(adc) {
  const { dryAdc, wetAdc } = state.config;
  if (dryAdc === wetAdc) return 0;
  const pct = ((dryAdc - adc) / (dryAdc - wetAdc)) * 100;
  return Math.max(0, Math.min(100, Number(pct.toFixed(1))));
}

function pushReading(adc) {
  state.rawAdc = Math.round(adc);
  const moisture = adcToMoisture(state.rawAdc);

  state.samples.push(moisture);
  while (state.samples.length > state.config.windowSize) {
    state.samples.shift();
  }

  const avg = state.samples.reduce((a, b) => a + b, 0) / state.samples.length;
  const avgFixed = Number(avg.toFixed(1));

  renderKPI(avgFixed);
  appendChart(avgFixed);
}

function renderKPI(moisture) {
  const el = document.getElementById("moistureValue");
  const badge = document.getElementById("statusBadge");
  const rawInfo = document.getElementById("rawInfo");

  el.textContent = `${moisture}%`;
  rawInfo.textContent = `ADC thô: ${state.rawAdc} | Cửa sổ lọc: ${state.samples.length}/${state.config.windowSize}`;

  if (moisture < 35) {
    badge.textContent = "Đất khô — cần tưới";
    badge.style.background = "#f97316";
    badge.style.color = "#0f172a";
  } else if (moisture > 80) {
    badge.textContent = "Quá ẩm — kiểm tra hạt hút ẩm";
    badge.style.background = "#38bdf8";
    badge.style.color = "#0f172a";
  } else {
    badge.textContent = "Độ ẩm tối ưu";
    badge.style.background = "#22c55e";
    badge.style.color = "#0f172a";
  }
}

function initChart() {
  const ctx = document.getElementById("moistureChart").getContext("2d");
  state.chart = new Chart(ctx, {
    type: "line",
    data: {
      labels: [],
      datasets: [{
        label: "Độ ẩm trung bình (%)",
        data: [],
        borderColor: "#22c55e",
        tension: 0.3,
        fill: false
      }]
    },
    options: {
      animation: false,
      scales: {
        y: { min: 0, max: 100 }
      }
    }
  });
}

function appendChart(val) {
  const now = new Date().toLocaleTimeString("vi-VN", { hour12: false });
  state.chart.data.labels.push(now);
  state.chart.data.datasets[0].data.push(val);
  if (state.chart.data.labels.length > 30) {
    state.chart.data.labels.shift();
    state.chart.data.datasets[0].data.shift();
  }
  state.chart.update();
}

// Thay hàm này bằng fetch(API_URL) khi nối ESP32/Firebase/Supabase
function tickSimulation() {
  if (!state.simulating) return;
  // Giả lập biến thiên + spike nhỏ nếu chạm hạt hydrogel
  const spike = Math.random() < 0.08 ? -450 : 0;
  const drift = (Math.random() - 0.45) * 90;
  state.rawAdc = Math.max(state.config.wetAdc, Math.min(state.config.dryAdc, state.rawAdc + drift + spike));
  pushReading(state.rawAdc);
}

document.getElementById("saveCalBtn").addEventListener("click", () => {
  state.config.dryAdc = Number(document.getElementById("dryAdc").value) || 3100;
  state.config.wetAdc = Number(document.getElementById("wetAdc").value) || 1350;
  state.config.windowSize = Number(document.getElementById("windowSize").value) || 10;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.config));
  pushReading(state.rawAdc);
});

document.getElementById("toggleSimBtn").addEventListener("click", (e) => {
  state.simulating = !state.simulating;
  e.target.textContent = state.simulating ? "Tạm dừng mô phỏng" : "Tiếp tục mô phỏng";
});

document.getElementById("waterBtn").addEventListener("click", () => {
  pushReading(state.rawAdc - 350);
});

loadConfig();
initChart();
pushReading(state.rawAdc);
setInterval(tickSimulation, 1500);