// 1. Importação do cliente Supabase
import { supabase } from '../src/lib/supabase.js';

// Variáveis de estado global do jogo
let usuarioAtual = null;
let fase = 1;
const MAX_FASES = 5;
let authModo = "login";

// Posição do personagem e colisão sólida do ponto de exclamação
let posX = 50;
let posY = 50;
const PLAYER_SIZE = 64;

const exclamacaoObj = {
    x: 514,
    y: 108,
    width: 60,
    height: 80
};
const MARGEM_PROXIMIDADE = 28;
let caixaAberta = false;

// Imagens das atividades de cada fase (1 a 5)
const IMAGENS_FASES = {
    1: new URL("../assets/fases/fase 1.png", import.meta.url).href,
    2: new URL("../assets/fases/fase 2.png", import.meta.url).href,
    3: new URL("../assets/fases/fase 3.png", import.meta.url).href,
    4: new URL("../assets/fases/fase 4.png", import.meta.url).href,
    5: new URL("../assets/fases/fase 5.png", import.meta.url).href
};

// Músicas por fase (em loop ao interagir com "E" nas fases)
const MUSICAS_POR_FASE = {
    1: new URL("../assets/Audio/jogo 1.wav", import.meta.url).href,
    2: new URL("../assets/Audio/jogo 2.wav", import.meta.url).href,
    3: new URL("../assets/Audio/jogo 3.wav", import.meta.url).href,
    4: new URL("../assets/Audio/jogo 4.wav", import.meta.url).href,
    5: new URL("../assets/Audio/jogo 5.wav", import.meta.url).href
};

// ===== CENÁRIO: CHÃO =====
// Duas variações de grama (ficam em assets/Cenário)
const CHAO_IMAGENS = {
    1: { src: new URL("../assets/Cenário/grama 1.png", import.meta.url).href, w: 356, h: 357 }, // grama com flores
    2: { src: new URL("../assets/Cenário/grama 2.png", import.meta.url).href, w: 358, h: 358 }  // grama com pedras
};

// As imagens de grama têm uma linha escura de 1px na borda; cortamos 2px de cada lado
const CHAO_CORTE_BORDA = 2;
const CHAO_TILE = 128;

// Mapa do chão (1 = grama simples, 2 = grama com pedras). Cada tile tem 128x128 px.
const MAPA_CHAO = [
    [1, 1, 1, 2, 1, 1, 2],
    [1, 2, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 2, 1, 1],
    [2, 1, 1, 1, 1, 2, 1]
];

// ===== CENÁRIO: ÁRVORES =====
// box = área real da árvore dentro da imagem: [x0, y0, x1, y1]
const TIPOS_ARVORE = {
    verde1:  { src: new URL("../assets/Cenário/image 1.png", import.meta.url).href, w: 458, h: 459, box: [86, 134, 396, 425], mult: 1 },
    verde2:  { src: new URL("../assets/Cenário/image 5.png", import.meta.url).href, w: 457, h: 460, box: [87, 115, 383, 448], mult: 0.95 },
    verde3:  { src: new URL("../assets/Cenário/image 6.png", import.meta.url).href, w: 461, h: 460, box: [72, 23, 401, 416],  mult: 0.85 },
    verde4:  { src: new URL("../assets/Cenário/image 7.png", import.meta.url).href, w: 459, h: 459, box: [59, 83, 360, 430],  mult: 1 },
    laranja: { src: new URL("../assets/Cenário/image 2.png", import.meta.url).href, w: 458, h: 458, box: [55, 83, 360, 430],  mult: 1 },
    roxa:    { src: new URL("../assets/Cenário/image 3.png", import.meta.url).href, w: 465, h: 458, box: [57, 82, 362, 429],  mult: 1 },
    azul:    { src: new URL("../assets/Cenário/image 8.png", import.meta.url).href, w: 459, h: 461, box: [54, 83, 359, 430],  mult: 1 },
    amarela: { src: new URL("../assets/Cenário/image 4.png", import.meta.url).href, w: 459, h: 456, box: [96, 203, 337, 444], mult: 1.4 }
};

// Árvores de cada fase (1 verde, 2 laranja, 3 roxa, 4 azul, 5 amarela)
const ARVORES_POR_FASE = {
    1: ["verde1", "verde2", "verde3", "verde4"],
    2: ["laranja"],
    3: ["roxa"],
    4: ["azul"],
    5: ["amarela"]
};

// As árvores são sorteadas a cada mudança de fase
const AREA_LARGURA = 792;
const AREA_ALTURA = 440;
const NUM_ARVORES = 6;          // quantidade de árvores no mapa
const ESCALA_ARVORE_MIN = 0.42; // tamanho mínimo
const ESCALA_ARVORE_MAX = 0.48; // tamanho máximo
const ESPACO_ENTRE_ARVORES = 40; // distância mínima (px) entre as copas das árvores

// Áreas onde nunca nasce árvore: início do personagem, exclamação e botão de mute
const ZONAS_SEM_ARVORE = [
    { x: 20,  y: 20, w: 130, h: 140 },
    { x: 470, y: 70, w: 150, h: 170 },
    { x: 730, y: 0,  w: 70,  h: 65 }
];

let arvoresNoMapa = [];

// Gancho reservado para futura música de fundo antes de iniciar as atividades
// const MUSICA_FUNDO_INICIAL = null;

let audioAtual = null;
let faseMusicaAtual = null;
let audioMutado = false;

function configurarImagemExclamacao() {
    const elExclamacao = document.getElementById("pontoExclamacao");
    if (!elExclamacao) return;

    const srcExclamacao = new URL("../assets/exclamacao.png", import.meta.url).href;
    elExclamacao.textContent = "";
    elExclamacao.style.backgroundImage = `url("${srcExclamacao}")`;
    elExclamacao.style.left = `${exclamacaoObj.x}px`;
    elExclamacao.style.top = `${exclamacaoObj.y}px`;
    elExclamacao.style.width = `${exclamacaoObj.width}px`;
    elExclamacao.style.height = `${exclamacaoObj.height}px`;
}

// Monta o chão do mapa com as duas variações de grama
function renderizarChao() {
    const area = document.getElementById("gameArea");
    if (!area) return;

    const chaoAntigo = document.getElementById("chaoMapa");
    if (chaoAntigo) chaoAntigo.remove();

    const chao = document.createElement("div");
    chao.id = "chaoMapa";
    chao.className = "chao";

    MAPA_CHAO.forEach((linha) => {
        linha.forEach((variacao) => {
            const tile = document.createElement("div");
            tile.className = "chao-tile";
            const img = CHAO_IMAGENS[variacao] || CHAO_IMAGENS[1];
            const escalaX = CHAO_TILE / (img.w - CHAO_CORTE_BORDA * 2);
            const escalaY = CHAO_TILE / (img.h - CHAO_CORTE_BORDA * 2);
            tile.style.backgroundImage = `url("${img.src}")`;
            tile.style.backgroundSize = `${img.w * escalaX}px ${img.h * escalaY}px`;
            tile.style.backgroundPosition = `${-CHAO_CORTE_BORDA * escalaX}px ${-CHAO_CORTE_BORDA * escalaY}px`;
            chao.appendChild(tile);
        });
    });

    // o chão fica sempre por baixo de todo o resto
    area.insertBefore(chao, area.firstChild);
}

function numeroAleatorio(min, max) {
    return min + Math.random() * (max - min);
}

function retangulosSeSobrepoem(r1, r2) {
    return (
        r1.x < r2.x + r2.w &&
        r1.x + r1.w > r2.x &&
        r1.y < r2.y + r2.h &&
        r1.y + r1.h > r2.y
    );
}

// Sorteia um layout: posições, tamanhos e tipos, sem sobrepor zonas proibidas e mantendo distância entre as árvores
function sortearLayoutArvores(tiposDaFase) {
    const colocadas = [];
    const zonasProibidas = [
        ...ZONAS_SEM_ARVORE,
        { x: posX - 20, y: posY - 20, w: PLAYER_SIZE + 40, h: PLAYER_SIZE + 40 }
    ];

    for (let i = 0; i < NUM_ARVORES; i++) {
        for (let tentativa = 0; tentativa < 150; tentativa++) {
            const tipo = TIPOS_ARVORE[tiposDaFase[Math.floor(Math.random() * tiposDaFase.length)]];
            const [x0, y0, x1, y1] = tipo.box;
            const esc = numeroAleatorio(ESCALA_ARVORE_MIN, ESCALA_ARVORE_MAX) * tipo.mult;

            const w = Math.round((x1 - x0) * esc);
            const h = Math.round((y1 - y0) * esc);
            const cx = Math.round(numeroAleatorio(w / 2 + 10, AREA_LARGURA - w / 2 - 10));
            const base = Math.round(numeroAleatorio(h + 10, AREA_ALTURA));

            const caixa = { x: cx - w / 2, y: base - h, w, h };
            if (zonasProibidas.some((z) => retangulosSeSobrepoem(caixa, z))) continue;

            // copa (um pouco menor que a imagem) mais a distância mínima entre árvores
            const copaW = w * 0.85;
            const copaH = h * 0.85;
            const espaco = {
                x: cx - copaW / 2 - ESPACO_ENTRE_ARVORES / 2,
                y: base - h + (h - copaH) / 2 - ESPACO_ENTRE_ARVORES / 2,
                w: copaW + ESPACO_ENTRE_ARVORES,
                h: copaH + ESPACO_ENTRE_ARVORES
            };
            if (colocadas.some((c) => retangulosSeSobrepoem(espaco, c.espaco))) continue;

            colocadas.push({ tipo, esc, w, h, cx, base, espaco, espelhar: Math.random() < 0.5 });
            break;
        }
    }

    return colocadas;
}

// Tenta vários sorteios e fica com o que conseguiu colocar mais árvores
function gerarArvoresAleatorias(tiposDaFase) {
    let melhor = [];
    for (let i = 0; i < 20; i++) {
        const layout = sortearLayoutArvores(tiposDaFase);
        if (layout.length > melhor.length) melhor = layout;
        if (melhor.length >= NUM_ARVORES) break;
    }
    return melhor;
}

// Desenha as árvores da fase atual (em posições aleatórias)
function renderizarArvores() {
    const area = document.getElementById("gameArea");
    if (!area) return;

    area.querySelectorAll(".arvore, .arvore-sombra").forEach((el) => el.remove());
    arvoresNoMapa = [];

    const faseSegura = Math.max(1, Math.min(fase, MAX_FASES));
    const tipos = ARVORES_POR_FASE[faseSegura];

    gerarArvoresAleatorias(tipos).forEach((arv) => {
        const { tipo, esc, w, h, cx, base, espelhar } = arv;
        const [x0, y0] = tipo.box;

        // sombra no chão, embaixo da árvore
        const larguraSombra = Math.round(w * 0.75);
        const alturaSombra = Math.max(12, Math.round(larguraSombra * 0.28));
        const sombra = document.createElement("div");
        sombra.className = "arvore-sombra";
        sombra.style.width = `${larguraSombra}px`;
        sombra.style.height = `${alturaSombra}px`;
        sombra.style.left = `${Math.round(cx - larguraSombra / 2 + 6)}px`;
        sombra.style.top = `${base - Math.round(alturaSombra / 2) - 2}px`;
        area.appendChild(sombra);

        const el = document.createElement("div");
        el.className = "arvore";
        el.style.width = `${w}px`;
        el.style.height = `${h}px`;
        el.style.left = `${Math.round(cx - w / 2)}px`;
        el.style.top = `${base - h}px`;
        el.style.backgroundImage = `url("${tipo.src}")`;
        el.style.backgroundSize = `${Math.round(tipo.w * esc)}px ${Math.round(tipo.h * esc)}px`;
        el.style.backgroundPosition = `${-Math.round(x0 * esc)}px ${-Math.round(y0 * esc)}px`;
        if (espelhar) el.style.transform = "scaleX(-1)";
        area.appendChild(el);

        // só o tronco (base da árvore) é sólido
        const largTronco = Math.round(w * 0.25);
        arvoresNoMapa.push({
            el,
            base,
            x: cx - largTronco / 2,
            y: base - 12,
            width: largTronco,
            height: 12
        });
    });

    atualizarProfundidadeArvores();
}

// Sombra que acompanha o personagem
function garantirSombraPlayer() {
    const area = document.getElementById("gameArea");
    if (!area) return null;

    let sombra = document.getElementById("sombraPlayer");
    if (!sombra) {
        sombra = document.createElement("div");
        sombra.id = "sombraPlayer";
        sombra.className = "sombra-player";
        area.appendChild(sombra);
    }
    return sombra;
}

function atualizarSombraPlayer() {
    const sombra = garantirSombraPlayer();
    if (!sombra) return;

    sombra.style.left = `${posX + 12}px`;
    sombra.style.top = `${posY + 43}px`;
}

function colideComArvore(novoX, novoY) {
    // usa só a parte dos "pés" do personagem
    const pe = { x: novoX + 14, y: novoY + 46, w: PLAYER_SIZE - 28, h: 18 };
    return arvoresNoMapa.some((a) =>
        pe.x < a.x + a.width &&
        pe.x + pe.w > a.x &&
        pe.y < a.y + a.height &&
        pe.y + pe.h > a.y
    );
}

function atualizarProfundidadeArvores() {
    const pes = posY + PLAYER_SIZE;
    arvoresNoMapa.forEach((a) => a.el.classList.toggle("na-frente", pes < a.base));
}

function colideComExclamacao(novoX, novoY) {
    return (
        novoX < exclamacaoObj.x + exclamacaoObj.width &&
        novoX + PLAYER_SIZE > exclamacaoObj.x &&
        novoY < exclamacaoObj.y + exclamacaoObj.height &&
        novoY + PLAYER_SIZE > exclamacaoObj.y
    );
}

function estaPertoDaExclamacao() {
    return (
        posX < exclamacaoObj.x + exclamacaoObj.width + MARGEM_PROXIMIDADE &&
        posX + PLAYER_SIZE > exclamacaoObj.x - MARGEM_PROXIMIDADE &&
        posY < exclamacaoObj.y + exclamacaoObj.height + MARGEM_PROXIMIDADE &&
        posY + PLAYER_SIZE > exclamacaoObj.y - MARGEM_PROXIMIDADE
    );
}

function garantirElementoAviso() {
    const gameArea = document.getElementById("gameArea");
    if (!gameArea) return null;

    let aviso = document.getElementById("avisoInteragir");
    if (!aviso) {
        aviso = document.createElement("div");
        aviso.id = "avisoInteragir";
        aviso.className = "aviso-interagir";
        aviso.textContent = "Aperte E para interagir";
        aviso.style.display = "none";
        gameArea.appendChild(aviso);
    }
    return aviso;
}

function renderizarConteudoInteracao() {
    const conteudo = document.getElementById("conteudoInteracao");
    if (!conteudo) return;

    const faseSegura = Math.max(1, Math.min(fase, MAX_FASES));
    const srcImagem = IMAGENS_FASES[faseSegura] || IMAGENS_FASES[1];

    conteudo.innerHTML = `<img src="${srcImagem}" alt="Atividade da Fase ${faseSegura}">`;
}

function atualizarBotaoMute() {
    const btnMute = document.getElementById("btnMute");
    const iconeAtivo = document.getElementById("iconeAudioAtivo");
    const iconeMudo = document.getElementById("iconeAudioMudo");

    if (btnMute) {
        btnMute.classList.toggle("mutado", audioMutado);
        btnMute.setAttribute("aria-label", audioMutado ? "Ativar áudio" : "Mutar áudio");
    }

    if (iconeAtivo) {
        iconeAtivo.style.display = audioMutado ? "none" : "block";
    }

    if (iconeMudo) {
        iconeMudo.style.display = audioMutado ? "block" : "none";
    }
}

function alternarMute() {
    audioMutado = !audioMutado;
    if (audioAtual) {
        audioAtual.muted = audioMutado;
    }
    atualizarBotaoMute();
}

function tocarMusicaDaFase(numeroFase, forcarReiniciar = false) {
    const faseSegura = Math.max(1, Math.min(numeroFase, MAX_FASES));
    const srcMusica = MUSICAS_POR_FASE[faseSegura];
    if (!srcMusica) return;

    if (!forcarReiniciar && faseMusicaAtual === faseSegura && audioAtual && !audioAtual.paused) {
        audioAtual.muted = audioMutado;
        return;
    }

    if (audioAtual) {
        audioAtual.pause();
        audioAtual.currentTime = 0;
    }

    audioAtual = new Audio(srcMusica);
    audioAtual.loop = true;
    audioAtual.muted = audioMutado;
    faseMusicaAtual = faseSegura;

    audioAtual.play().catch((erro) => {
        console.warn("Erro ao reproduzir música da fase:", erro);
    });
}

function pararMusica() {
    if (audioAtual) {
        audioAtual.pause();
        audioAtual.currentTime = 0;
    }
    faseMusicaAtual = null;
}

function atualizarEstadoInteracao() {
    const aviso = garantirElementoAviso();
    const caixa = document.getElementById("caixaInteracao");
    if (!aviso || !caixa) return;

    const perto = estaPertoDaExclamacao();

    if (!perto) {
        if (caixaAberta) {
            caixaAberta = false;
            pararMusica();
        }
        caixa.style.display = "none";
        aviso.style.display = "none";
        return;
    }

    if (caixaAberta) {
        aviso.style.display = "none";
        renderizarConteudoInteracao();
        caixa.style.display = "block";
        tocarMusicaDaFase(fase, false);
    } else {
        caixa.style.display = "none";
        aviso.style.display = "block";
        pararMusica();
    }
}

function atualizarEstadoDocumentacao() {
    const secaoDocumentacao = document.getElementById("documentacao");
    const linksDocumentacao = document.querySelectorAll(".nav-doc-item, .footer-doc-item");

    if (secaoDocumentacao) {
        secaoDocumentacao.style.display = usuarioAtual ? "block" : "none";
    }

    linksDocumentacao.forEach((item) => {
        item.style.display = usuarioAtual ? "block" : "none";
    });
}

function ajustarMensagem(texto, cor = "red") {
    const msg = document.getElementById("mensagem-auth");
    if (msg) {
        msg.textContent = texto;
        msg.style.color = cor;
    }
}

function definirCarregamento(carregando) {
    const submitButton = document.getElementById("authSubmitBtn");
    if (!submitButton) return;

    submitButton.disabled = carregando;
    submitButton.textContent = carregando
        ? "Aguarde..."
        : (authModo === "login" ? "Entrar" : "Cadastrar");
}

function obterEmailDoUsuario(usuario) {
    const usuarioSanitizado = usuario
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9_-]/g, "");

    if (!usuarioSanitizado) {
        throw new Error("O usuário deve conter pelo menos uma letra ou número.");
    }

    return `${usuarioSanitizado}@jogo.com`;
}

function obterMensagemDeErroAuth(erro, acao) {
    const codigo = erro?.code || "";
    const mensagem = erro?.message || "";

    if (codigo === "email_not_confirmed" || mensagem.toLowerCase().includes("email not confirmed")) {
        return "Esta conta ainda não foi confirmada. Confirme-a no painel do Supabase em Authentication > Users.";
    }
    if (codigo === "invalid_credentials" || mensagem.toLowerCase().includes("invalid login credentials")) {
        return "Usuário ou senha incorretos.";
    }
    if (codigo === "user_already_exists" || mensagem.includes("User already registered")) {
        return "Este usuário já está cadastrado!";
    }
    if (codigo === "weak_password" || mensagem.includes("Password should be at least")) {
        return "A senha deve ter no mínimo 6 caracteres!";
    }
    if (codigo === "over_email_send_rate_limit") {
        return "Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.";
    }
    if (mensagem.toLowerCase().includes("failed to fetch") || mensagem.toLowerCase().includes("network")) {
        return "Não foi possível conectar ao Supabase. Verifique sua conexão e as configurações do projeto.";
    }

    return mensagem || (acao === "cadastro" ? "Erro ao cadastrar." : "Erro ao entrar.");
}

function alternarModo(modo) {
    authModo = modo;

    const tabLogin = document.getElementById("tabLogin");
    const tabCadastro = document.getElementById("tabCadastro");
    const submitButton = document.getElementById("authSubmitBtn");
    const title = document.getElementById("authTitle");
    const subtitle = document.getElementById("authSubtitle");

    const isLogin = modo === "login";

    if (tabLogin) tabLogin.classList.toggle("active", isLogin);
    if (tabCadastro) tabCadastro.classList.toggle("active", !isLogin);

    if (title) title.textContent = isLogin ? "Entrar na sua conta" : "Crie sua conta";
    if (subtitle) {
        subtitle.textContent = isLogin
            ? "Acesse seu progresso e continue a jornada."
            : "Cadastre-se para salvar seu avanço no jogo.";
    }

    if (submitButton) {
        submitButton.textContent = isLogin ? "Entrar" : "Cadastrar";
    }
}

function mostrarLogin(mensagem = "") {
    const elLogin = document.getElementById("login");
    const elJogar = document.getElementById("jogar");
    const elJogo = document.getElementById("jogo");

    if (elLogin) elLogin.style.display = "flex";
    if (elJogar) elJogar.style.display = "none";
    if (elJogo) elJogo.style.display = "none";

    ajustarMensagem(mensagem);
    alternarModo("login");

    const elUsuario = document.getElementById("usuario");
    if (elUsuario) elUsuario.focus();
}

// LOGIN NO SUPABASE
async function entrar() {
    const elUsuario = document.getElementById("usuario");
    const elSenha = document.getElementById("senha");

    const usuario = elUsuario ? elUsuario.value.trim() : "";
    const senha = elSenha ? elSenha.value : "";

    if (!usuario || !senha) {
        ajustarMensagem("Preencha usuário e senha!");
        return;
    }

    try {
        const emailFicticio = obterEmailDoUsuario(usuario);
        definirCarregamento(true);

        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
            email: emailFicticio,
            password: senha
        });

        if (authError) throw authError;
        if (!authData?.session || !authData.user) {
            throw new Error("O login não criou uma sessão válida.");
        }

        const user = authData.user;
        usuarioAtual = user.id;

        const { data: docSnap, error: docError } = await supabase
            .from("Cadastro")
            .select("Fase")
            .eq("id", user.id)
            .maybeSingle();

        if (docError) throw docError;

        if (docSnap && docSnap.Fase) {
            fase = Math.min(docSnap.Fase, MAX_FASES);
        } else {
            fase = 1;
        }

        const elLogin = document.getElementById("login");
        const elJogar = document.getElementById("jogar");
        const elJogo = document.getElementById("jogo");
        const elBemVindo = document.getElementById("bemVindo");

        if (elLogin) elLogin.style.display = "none";
        if (elJogar) elJogar.style.display = "none";
        if (elJogo) elJogo.style.display = "block";
        if (elBemVindo) elBemVindo.textContent = "Bem-vindo, " + usuario + "!";

        atualizarInterfaceProgresso();
        atualizarEstadoDocumentacao();
        atualizarEstadoInteracao();
        ajustarMensagem("Login realizado com sucesso!", "green");
    } catch (erro) {
        console.error("Erro no login:", erro);
        ajustarMensagem(obterMensagemDeErroAuth(erro, "login"));
    } finally {
        definirCarregamento(false);
    }
}

// CADASTRO NO SUPABASE
async function cadastrar() {
    const elUsuario = document.getElementById("usuario");
    const elSenha = document.getElementById("senha");

    const usuario = elUsuario ? elUsuario.value.trim() : "";
    const senha = elSenha ? elSenha.value : "";

    if (!usuario || !senha) {
        ajustarMensagem("Preencha usuário e senha!");
        return;
    }

    try {
        const emailFicticio = obterEmailDoUsuario(usuario);
        definirCarregamento(true);

        const { data: authData, error: authError } = await supabase.auth.signUp({
            email: emailFicticio,
            password: senha
        });

        if (authError) throw authError;

        const user = authData.user;
        if (!user) {
            throw new Error("O cadastro não criou o usuário no Supabase.");
        }

        if (!authData.session) {
            await supabase.auth.signOut();
            ajustarMensagem(
                "Cadastro criado, mas a confirmação de e-mail está ativa. No Supabase, desative-a em Authentication > Providers > Email ou confirme o usuário no painel.",
                "red"
            );
            return;
        }

        usuarioAtual = user.id;

        const { error: dbError } = await supabase
            .from("Cadastro")
            .upsert({
                id: user.id,
                Nome: usuario,
                Fase: 1
            });

        if (dbError) throw dbError;

        ajustarMensagem("Cadastrado com sucesso! Clique em Entrar.", "green");
        alternarModo("login");
        atualizarEstadoDocumentacao();
    } catch (erro) {
        console.error("Erro no cadastro:", erro);
        ajustarMensagem(obterMensagemDeErroAuth(erro, "cadastro"));
    } finally {
        definirCarregamento(false);
    }
}

// SALVAR PROGRESSO
async function salvarProgresso(novaFase) {
    if (!usuarioAtual) return;

    const faseValidada = Math.max(1, Math.min(novaFase, MAX_FASES));

    try {
        const { error } = await supabase
            .from("Cadastro")
            .upsert({
                id: usuarioAtual,
                Fase: faseValidada
            }, { onConflict: "id" });

        if (error) throw error;

        fase = faseValidada;
        atualizarInterfaceProgresso();
        if (caixaAberta) {
            renderizarConteudoInteracao();
            tocarMusicaDaFase(fase, true);
        }
    } catch (erro) {
        console.error("Erro ao salvar progresso", erro);
    }
}

async function logout() {
    pararMusica();
    await supabase.auth.signOut();
    usuarioAtual = null;
    fase = 1;
    caixaAberta = false;
    mostrarLogin("");
    atualizarEstadoDocumentacao();
}

async function restaurarSessao() {
    try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;

        const session = data?.session;
        if (!session?.user) {
            mostrarLogin("");
            return;
        }

        usuarioAtual = session.user.id;

        const { data: docSnap, error: docError } = await supabase
            .from("Cadastro")
            .select("Fase")
            .eq("id", usuarioAtual)
            .maybeSingle();

        if (docError) throw docError;
        fase = Math.min(docSnap?.Fase || 1, MAX_FASES);

        const elLogin = document.getElementById("login");
        const elJogo = document.getElementById("jogo");
        if (elLogin) elLogin.style.display = "none";
        if (elJogo) elJogo.style.display = "block";

        atualizarInterfaceProgresso();
        atualizarEstadoDocumentacao();
        atualizarEstadoInteracao();
    } catch (erro) {
        console.error("Erro ao restaurar sessão:", erro);
        await supabase.auth.signOut();
        mostrarLogin(obterMensagemDeErroAuth(erro, "login"));
    }
}

function avancarFase() {
    if (fase < MAX_FASES) {
        const novaFase = fase + 1;
        salvarProgresso(novaFase);
    }
}

function voltarFase() {
    if (fase > 1) {
        const novaFase = fase - 1;
        salvarProgresso(novaFase);
    }
}

function atualizarInterfaceProgresso() {
    const elFase = document.getElementById("faseAtual");
    const elBarra = document.getElementById("barraProgresso");
    const btnAvancar = document.getElementById("btnAvancar");

    if (elFase) elFase.innerText = fase;

    if (elBarra) {
        const porcentagem = ((fase - 1) / (MAX_FASES - 1)) * 100;
        elBarra.style.width = `${Math.min(Math.max(porcentagem, 0), 100)}%`;
    }

    if (btnAvancar) {
        btnAvancar.disabled = (fase >= MAX_FASES);
    }

    // árvores do mapa mudam de acordo com a fase
    renderizarArvores();
}

// CONTROLE DE TECLADO E MOVIMENTAÇÃO
document.addEventListener("keydown", function (event) {
    const elJogo = document.getElementById("jogo");
    if (!elJogo || elJogo.style.display !== "block") return;

    const tecla = event.key.toLowerCase();

    if (tecla === "e") {
        event.preventDefault();
        if (estaPertoDaExclamacao()) {
            caixaAberta = !caixaAberta;
            atualizarEstadoInteracao();
        }
        return;
    }

    if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(tecla)) {
        event.preventDefault();
    }

    const player = document.getElementById("player");
    if (!player) return;

    let proximoX = posX;
    let proximoY = posY;

    if ((tecla === "arrowright" || tecla === "d") && posX < 736) proximoX += 10;
    if ((tecla === "arrowleft" || tecla === "a") && posX > 0) proximoX -= 10;
    if ((tecla === "arrowup" || tecla === "w") && posY > 0) proximoY -= 10;
    if ((tecla === "arrowdown" || tecla === "s") && posY < 386) proximoY += 10;

    // evita ficar preso caso já esteja sobre um tronco (ex.: ao trocar de fase)
    const bloqueadoPorArvore = colideComArvore(proximoX, proximoY) && !colideComArvore(posX, posY);

    if (!colideComExclamacao(proximoX, proximoY) && !bloqueadoPorArvore) {
        posX = proximoX;
        posY = proximoY;
        player.style.left = posX + "px";
        player.style.top = posY + "px";
    }

    atualizarSombraPlayer();
    atualizarProfundidadeArvores();
    atualizarEstadoInteracao();
});

// INICIALIZAÇÃO E EVENTOS DE CLIQUE
document.addEventListener("DOMContentLoaded", () => {
    renderizarChao();
    renderizarArvores();
    atualizarSombraPlayer();
    configurarImagemExclamacao();
    garantirElementoAviso();
    atualizarBotaoMute();

    const btnMute = document.getElementById("btnMute");
    const menuBtn = document.getElementById("menuBtn");
    const navMenu = document.getElementById("navMenu");
    const tabLogin = document.getElementById("tabLogin");
    const tabCadastro = document.getElementById("tabCadastro");
    const submitButton = document.getElementById("authSubmitBtn");
    const btnAvancar = document.getElementById("btnAvancar");
    const btnVoltar = document.getElementById("btnVoltar");
    const btnLogout = document.getElementById("btnLogout");

    if (btnMute) {
        btnMute.addEventListener("click", (e) => {
            e.preventDefault();
            alternarMute();
        });
    }

    if (menuBtn && navMenu) {
        menuBtn.addEventListener("click", () => {
            navMenu.classList.toggle("active");
        });

        document.querySelectorAll(".nav-menu a").forEach((link) => {
            link.addEventListener("click", () => navMenu.classList.remove("active"));
        });
    }

    if (tabLogin) {
        tabLogin.addEventListener("click", (e) => {
            e.preventDefault();
            alternarModo("login");
        });
    }

    if (tabCadastro) {
        tabCadastro.addEventListener("click", (e) => {
            e.preventDefault();
            alternarModo("cadastro");
        });
    }

    if (submitButton) {
        submitButton.addEventListener("click", (e) => {
            e.preventDefault();
            if (authModo === "login") {
                entrar();
            } else {
                cadastrar();
            }
        });
    }

    if (btnAvancar) {
        btnAvancar.addEventListener("click", (e) => {
            e.preventDefault();
            avancarFase();
        });
    }

    if (btnVoltar) {
        btnVoltar.addEventListener("click", (e) => {
            e.preventDefault();
            voltarFase();
        });
    }

    if (btnLogout) {
        btnLogout.addEventListener("click", (e) => {
            e.preventDefault();
            logout();
        });
    }

    atualizarEstadoDocumentacao();
    restaurarSessao();
});

// EXPORTAÇÃO GLOBAL PARA EVENTOS ONCLICK DO HTML
window.mostrarLogin = (msg) => mostrarLogin(msg);
window.entrar = () => entrar();
window.cadastrar = () => cadastrar();
window.avancarFase = () => avancarFase();
window.voltarFase = () => voltarFase();
window.logout = () => logout();
window.alternarModo = (modo) => alternarModo(modo);