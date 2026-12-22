// Ozzy Pet — catálogo com área do administrador (Firebase)
// Os 30 produtos originais continuam no index.html.
// Produtos novos cadastrados no painel ficam na coleção "produtos_ozzy"
// do Firestore e aparecem para todos os visitantes, sem mexer no código.
// O login usa o mesmo Firebase Auth dos outros sites (projeto minhas-vendas).

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAN8jM6CJgV52SpJuzl1Pw-2EifgAu6-M8",
  authDomain: "minhas-vendas-668ae.firebaseapp.com",
  projectId: "minhas-vendas-668ae",
  storageBucket: "minhas-vendas-668ae.firebasestorage.app",
  messagingSenderId: "72175547279",
  appId: "1:72175547279:web:a1b1444e16da7769dad1fa",
  measurementId: "G-L1PGSH53KR"
};

let db = null;
let auth = null;
if (typeof firebase !== "undefined") {
  firebase.initializeApp(FIREBASE_CONFIG);
  db = firebase.firestore();
  auth = firebase.auth();
}

function escapar(s) {
  return String(s || "").replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
function formatarPreco(valor) {
  const texto = String(valor || "").trim();
  if (!texto) return "";
  return texto.startsWith("R$") ? texto : "R$ " + texto;
}

// ---------- Filtro por categoria ----------
const botoesFiltro = [].slice.call(document.querySelectorAll(".filtro"));
let filtroAtual = "todos";
function aplicarFiltro() {
  let visiveis = 0;
  document.querySelectorAll("#grid .card").forEach(function (card) {
    const mostrar = filtroAtual === "todos" || card.dataset.cat === filtroAtual;
    card.hidden = !mostrar;
    if (mostrar) visiveis++;
  });
  const contagem = document.getElementById("contagem");
  if (contagem) contagem.textContent = filtroAtual === "todos"
    ? "Mostrando os " + visiveis + " produtos"
    : "Mostrando " + visiveis + " produto(s) em " + filtroAtual;
  const vazio = document.getElementById("vazio");
  if (vazio) vazio.hidden = visiveis > 0;
}
function atualizarContagens() {
  botoesFiltro.forEach(function (b) {
    const f = b.dataset.f;
    const total = f === "todos"
      ? document.querySelectorAll("#grid .card").length
      : document.querySelectorAll('#grid .card[data-cat="' + f + '"]').length;
    const n = b.querySelector(".n");
    if (n) n.textContent = total;
  });
}
botoesFiltro.forEach(function (b) {
  b.addEventListener("click", function () {
    filtroAtual = b.dataset.f;
    botoesFiltro.forEach(function (x) {
      x.classList.toggle("ativo", x === b);
      x.setAttribute("aria-pressed", x === b ? "true" : "false");
    });
    aplicarFiltro();
  });
});

// ---------- Produtos cadastrados no painel ----------
function cartaoProduto(produto) {
  const a = document.createElement("a");
  a.className = "card";
  a.dataset.cat = produto.categoria || "Conforto";
  a.href = produto.link || "#";
  a.target = "_blank";
  a.rel = "noopener";
  a.innerHTML =
    '<span class="foto">' + (produto.foto ? '<img src="' + escapar(produto.foto) + '" alt="' + escapar(produto.nome) + '" loading="lazy">' : "") + "</span>" +
    '<span class="info"><span class="cat">' + escapar(produto.categoria) + "</span>" +
    "<h3>" + escapar(produto.nome) + "</h3>" +
    '<span class="preco">' + escapar(formatarPreco(produto.preco)) + "</span>" +
    '<span class="btn">Comprar no Mercado Livre</span></span>';
  return a;
}
async function carregarProdutos() {
  if (!db) return;
  try {
    const snap = await db.collection("produtos_ozzy").orderBy("criadoEm").get();
    const grid = document.getElementById("grid");
    snap.forEach(function (doc) { grid.appendChild(cartaoProduto(doc.data())); });
    atualizarContagens();
    aplicarFiltro();
  } catch (err) {
    console.warn("Não foi possível carregar os produtos do painel.", err);
  }
}

// ---------- Área do administrador ----------
const modal = document.getElementById("modal-admin");
const telaLogin = document.getElementById("tela-login");
const telaPainel = document.getElementById("tela-painel");
const erroLogin = document.getElementById("erro-login");
const statusPainel = document.getElementById("status-painel");
const listaAdmin = document.getElementById("lista-admin");

function abrirModal() {
  modal.classList.add("aberto");
  if (auth && auth.currentUser) mostrarPainel();
  else { telaLogin.hidden = false; telaPainel.hidden = true; }
}
function fecharModal() { modal.classList.remove("aberto"); }

document.getElementById("abrir-admin").addEventListener("click", abrirModal);
document.getElementById("fechar-admin").addEventListener("click", fecharModal);
document.getElementById("fechar-painel").addEventListener("click", fecharModal);
modal.addEventListener("click", function (e) { if (e.target === modal) fecharModal(); });

document.getElementById("form-login").addEventListener("submit", async function (e) {
  e.preventDefault();
  erroLogin.textContent = "";
  try {
    await auth.signInWithEmailAndPassword(
      document.getElementById("login-email").value.trim(),
      document.getElementById("login-senha").value
    );
    mostrarPainel();
  } catch (err) {
    erroLogin.textContent = "E-mail ou senha incorretos.";
  }
});
document.getElementById("sair-admin").addEventListener("click", async function () {
  await auth.signOut();
  fecharModal();
});

async function mostrarPainel() {
  telaLogin.hidden = true;
  telaPainel.hidden = false;
  statusPainel.textContent = "Banco conectado: os produtos cadastrados aqui aparecem para todos os visitantes.";
  await listarProdutosAdmin();
}
async function listarProdutosAdmin() {
  listaAdmin.innerHTML = "";
  if (!db) return;
  const snap = await db.collection("produtos_ozzy").orderBy("criadoEm").get();
  if (snap.empty) {
    listaAdmin.innerHTML = "<p>Nenhum produto cadastrado pelo painel ainda.</p>";
    return;
  }
  snap.forEach(function (doc) {
    const produto = doc.data();
    const item = document.createElement("div");
    item.className = "item-admin";
    item.innerHTML = "<span>" + escapar(produto.nome) + " — " + escapar(formatarPreco(produto.preco)) + "</span>";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "Remover";
    btn.addEventListener("click", async function () {
      if (!confirm('Remover o produto "' + produto.nome + '" do site?')) return;
      await db.collection("produtos_ozzy").doc(doc.id).delete();
      location.reload();
    });
    item.appendChild(btn);
    listaAdmin.appendChild(item);
  });
}
function lerFoto(arquivo) {
  return new Promise(function (resolve, reject) {
    const img = new Image();
    const url = URL.createObjectURL(arquivo);
    img.onload = function () {
      const max = 600;
      const escala = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * escala);
      canvas.height = Math.round(img.height * escala);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = reject;
    img.src = url;
  });
}
document.getElementById("form-produto").addEventListener("submit", async function (e) {
  e.preventDefault();
  const nome = document.getElementById("produto-nome").value.trim();
  const categoria = document.getElementById("produto-categoria").value;
  const preco = document.getElementById("produto-preco").value.trim();
  const link = document.getElementById("produto-link").value.trim();
  const fotoUrl = document.getElementById("produto-foto-url").value.trim();
  const fotoArquivo = document.getElementById("produto-foto-arquivo").files[0];
  if (!nome || !preco || !link) { alert("Preencha nome, preço e link do Mercado Livre."); return; }
  let foto = fotoUrl;
  if (fotoArquivo) foto = await lerFoto(fotoArquivo);
  await db.collection("produtos_ozzy").add({
    nome: nome, categoria: categoria, preco: preco, link: link, foto: foto,
    criadoEm: firebase.firestore.FieldValue.serverTimestamp()
  });
  alert("Produto cadastrado! Ele já aparece para todos os visitantes.");
  e.target.reset();
  location.reload();
});

atualizarContagens();
aplicarFiltro();
carregarProdutos();
