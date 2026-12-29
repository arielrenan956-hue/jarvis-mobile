const $ = id => document.getElementById(id);
const messagesEl = $("messages");
let conversation = [];
let voiceEnabled = true;
let recognition = null;
let installPrompt = null;

function setStatus(ok, label) {
  $("statusText").textContent = label;
  $("statusDot").parentElement.classList.toggle("online", ok);
}
function setActivity(label, busy=false) {
  $("activity").textContent = label;
  $("coreState").textContent = busy ? "ACTIVE" : "READY";
  $("reactor").classList.toggle("busy", busy);
}
function addMessage(role, text) {
  const row = document.createElement("div");
  row.className = `message ${role}`;
  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = role === "assistant" ? "J" : "U";
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  const name = document.createElement("b");
  name.textContent = role === "assistant" ? "JARVIS" : "VOCÊ";
  const p = document.createElement("p");
  p.textContent = text;
  bubble.append(name, p); row.append(avatar, bubble);
  messagesEl.append(row); messagesEl.scrollTop = messagesEl.scrollHeight;
}
function speak(text) {
  if (!voiceEnabled || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "pt-BR"; utterance.rate = 1; utterance.pitch = 0.92;
  window.speechSynthesis.speak(utterance);
}
async function checkHealth() {
  try {
    const r = await fetch("/api/health");
    const data = await r.json();
    setStatus(data.configured, data.configured ? "Servidor configurado" : "Aguardando servidor");
    $("subtitle").textContent = data.configured ? "Conexão com o sistema disponível." : "A interface está pronta; falta configurar o servidor.";
    if (!data.configured) setActivity("AGUARDANDO CONFIGURAÇÃO");
  } catch {
    setStatus(false, "Sem conexão");
  }
}
async function sendMessage(text) {
  const value = text.trim();
  if (!value) return;
  conversation.push({role:"user", content:value});
  addMessage("user", value);
  $("messageInput").value = "";
  $("sendBtn").disabled = true;
  setActivity("PROCESSANDO SOLICITAÇÃO", true);
  try {
    const response = await fetch("/api/chat", {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({messages:conversation})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Erro HTTP ${response.status}`);
    conversation.push({role:"assistant", content:data.answer});
    addMessage("assistant", data.answer);
    speak(data.answer);
    setActivity("RESPOSTA CONCLUÍDA");
  } catch (error) {
    const msg = error.message || "Falha ao conectar.";
    addMessage("assistant", `Não consegui concluir a solicitação. ${msg}`);
    setActivity("CONEXÃO INDISPONÍVEL");
  } finally {
    $("sendBtn").disabled = false;
    $("messageInput").focus();
  }
}
$("chatForm").addEventListener("submit", e => {e.preventDefault(); sendMessage($("messageInput").value);});
$("messageInput").addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) {e.preventDefault(); $("chatForm").requestSubmit();}
});
$("clearBtn").addEventListener("click", () => {
  conversation = []; messagesEl.replaceChildren();
  addMessage("assistant", "Histórico desta sessão limpo. Como posso ajudar?");
});
$("voiceBtn").addEventListener("click", () => {
  voiceEnabled = !voiceEnabled;
  $("voiceBtn").classList.toggle("active", voiceEnabled);
  $("voiceBtn").querySelector("b").textContent = voiceEnabled ? "Voz ligada" : "Voz desligada";
  if (!voiceEnabled && "speechSynthesis" in window) window.speechSynthesis.cancel();
});
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = "pt-BR"; recognition.interimResults = false; recognition.maxAlternatives = 1;
  recognition.onstart = () => {setActivity("OUVINDO", true); $("micBtn").querySelector("b").textContent="Ouvindo...";};
  recognition.onresult = event => {
    const transcript = event.results[0][0].transcript;
    $("messageInput").value = transcript;
    sendMessage(transcript);
  };
  recognition.onerror = event => {
    setActivity("MICROFONE INDISPONÍVEL");
    $("hint").textContent = `Não foi possível reconhecer a fala (${event.error}). Você também pode digitar.`;
  };
  recognition.onend = () => {$("micBtn").querySelector("b").textContent="Falar"; if (!$("sendBtn").disabled) setActivity("SISTEMA EM ESPERA");};
  $("micBtn").addEventListener("click", () => {
    try { recognition.start(); } catch { $("hint").textContent="O reconhecimento já está ativo. Aguarde e tente novamente."; }
  });
} else {
  $("micBtn").disabled = true;
  $("micBtn").querySelector("b").textContent = "Voz não suportada";
  $("hint").textContent = "Este navegador não oferece reconhecimento de voz. Digite sua mensagem ou use outro navegador compatível.";
}
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault(); installPrompt = event; $("installBtn").classList.remove("hidden");
});
$("installBtn").addEventListener("click", async () => {
  if (!installPrompt) return;
  installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null;
  $("installBtn").classList.add("hidden");
});
if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("/service-worker.js").catch(()=>{}));
checkHealth();
