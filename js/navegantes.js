import { saveScore, getTopScores } from './leaderboard.js';

// 1. SISTEMA DE AUDIO NAVAL
const sounds = {
    bg: new Audio('audio/navegantes/bg-music.mp3'),
    correct: new Audio('audio/navegantes/correct.mp3'),
    wrong: new Audio('audio/navegantes/wrong.mp3'),
    click: new Audio('audio/navegantes/click.mp3'),
    victory: new Audio('audio/navegantes/victory.mp3')
};
sounds.bg.loop = true;

let isAudioActive = localStorage.getItem('multiverse_audio_active') !== 'false';
let bgVolume = parseFloat(localStorage.getItem('multiverse_bg_vol')) || 0.5;
let sfxVolume = parseFloat(localStorage.getItem('multiverse_sfx_vol')) || 0.3;

function applyVolumes() {
    const btn = document.getElementById('btn-audio');
    if (isAudioActive) {
        sounds.bg.volume = bgVolume;
        if (btn) btn.innerText = '🔊 Sound ON';
        sounds.bg.play().catch(() => {});
    } else {
        sounds.bg.pause();
        sounds.bg.volume = 0;
        if (btn) btn.innerText = '🔇 Sound OFF';
    }
    localStorage.setItem('multiverse_audio_active', isAudioActive);
    localStorage.setItem('multiverse_bg_vol', bgVolume);
    localStorage.setItem('multiverse_sfx_vol', sfxVolume);
}

function updateVolumes() {
    bgVolume = parseFloat(document.getElementById('volume-bg').value);
    sfxVolume = parseFloat(document.getElementById('volume-sfx').value);
    applyVolumes();
}

function toggleAudio() {
    isAudioActive = !isAudioActive;
    applyVolumes();
}

function playSFX(type) {
    if (isAudioActive && sounds[type]) {
        sounds[type].currentTime = 0;
        sounds[type].volume = sfxVolume;
        sounds[type].play().catch(() => {});
    }
}

function openAudioSettings() { document.getElementById('modal-audio-settings').classList.remove('hidden'); }
function closeAudioSettings() { document.getElementById('modal-audio-settings').classList.add('hidden'); }

document.addEventListener('click', e => {
    if (e.target.tagName === 'BUTTON' || e.target.closest('button')) playSFX('click');
});

applyVolumes();

// 2. ESTADO DEL JUEGO Y LOGICA DE EVENTOS
let selectedServer = 'isla1'; 
let currentActiveServer = 'isla1';
let difficultyLevel = 1;

let gameMode = 'solitario';
let playerName = "Capitán Corsario";
let team1Name = "La Perla Negra";
let team2Name = "El Holandés Yerto";

let scoreTeam1 = 0;
let scoreTeam2 = 0;
let soloCorrect = 0;
let soloTotal = 0;

let serverStats = {
    isla1: { correct: 0, total: 0, name: "Isla 1: Reglas de Potencias" },
    isla2: { correct: 0, total: 0, name: "Isla 2: Exponentes Negativos" },
    isla3: { correct: 0, total: 0, name: "Isla 3: Radicación y Cancelación" }
};

let currentTurn = 1; 
let currentRound = 1;
let maxRounds = 10;
let correctAnswer = "";
let questionType = 'mixed';
let currentQuestionMode = 'multiple';

const screenCover = document.getElementById('screen-cover');

let cableState = { selectedLeft: null, matches: [], pairs: [] };
let sequenceExpectedOrder = [];
let currentSequenceOrder = [];

function startFromCover() {
    if (screenCover && !screenCover.classList.contains('hidden')) openStory();
}

document.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
        if (screenCover && !screenCover.classList.contains('hidden')) {
            startFromCover();
        }
    }
});

if (screenCover) screenCover.addEventListener('click', startFromCover);

// Introducción narrativa; no interviene en partidas, puntuaciones ni Firebase.
const storyPages = [
    {
        chapter: 'CAPÍTULO I', title: 'El mapa de las mareas olvidadas',
        image: 'img/navegantes/escena01.webp', alt: 'Los dos capitanes descifran un mapa antiguo en su galeón',
        paragraphs: [
            'En lo más profundo del océano, una antigua leyenda habla de un archipiélago que desapareció de todos los mapas. Sus islas, cuentan los marineros, guardan los secretos del Exponente Perdido: un conocimiento capaz de revelar rutas imposibles y tesoros inimaginables.',
            'Una tarde, dos capitanes que comparten el mando de un mismo galeón encuentran un mapa marcado con extraños símbolos. Ninguno puede descifrarlo por sí solo. Al unir sus ideas y conocimientos matemáticos, descubren una ruta que apunta hacia las mareas olvidadas.',
            'Sin perder tiempo, reúnen a su tripulación. La aventura está por comenzar.'
        ]
    },
    {
        chapter: 'CAPÍTULO II', title: 'Las tres islas del destino',
        image: 'img/navegantes/escena02.webp', alt: 'Los capitanes contemplan tres islas, un remolino y una gruta luminosa',
        paragraphs: [
            'Tras días de navegación, el horizonte revela tres islas rodeadas de corrientes misteriosas. El mapa advierte que ninguna embarcación podrá cruzarlas sin comprender las leyes de las matemáticas.',
            'En la primera, el Viento en la Popa exige dominar las potencias y sus propiedades. En la segunda, el Remolino del Inverso desafía a quien ignore los exponentes negativos. En la tercera, el Cerrojo de la Gruta solo cede ante quienes comprenden las raíces y la cancelación de potencias.',
            'Los capitanes consultan el mapa, escuchan a su tripulación y acuerdan enfrentar cada desafío juntos. Tres islas. Tres secretos. Una misma travesía.'
        ]
    },
    {
        chapter: 'CAPÍTULO III', title: 'El juramento del Abismo',
        image: 'img/navegantes/escena03.webp', alt: 'Los capitanes afrontan juntos al legendario Calamar del Abismo',
        paragraphs: [
            'Más allá de las tres islas aguarda el verdadero guardián del tesoro: el legendario Calamar del Abismo. Sus tentáculos se alzan entre relámpagos y olas gigantescas, como si el propio océano quisiera poner a prueba a los navegantes.',
            'Una capitana toma el timón mientras su compañero prepara la defensa del galeón. Ambos saben que ninguna espada bastará: deberán confiar en lo aprendido, resolver cada desafío y actuar como una sola tripulación.',
            'El mapa señala la última ruta. El destino está en sus manos. ¡Es hora de levar anclas y escribir su propia leyenda!'
        ]
    }
];
let storyIndex = 0;
function openStory() { storyIndex = 0; renderStoryPage(); showScreen('screen-story'); }
function renderStoryPage() {
    const page = storyPages[storyIndex];
    document.getElementById('story-progress').textContent = `Capítulo ${storyIndex + 1} de ${storyPages.length}`;
    document.getElementById('story-chapter').textContent = page.chapter;
    document.getElementById('story-title').textContent = page.title;
    const img = document.getElementById('story-image'); img.src = page.image; img.alt = page.alt;
    const textBox = document.getElementById('story-text'); textBox.replaceChildren();
    page.paragraphs.forEach(paragraph => { const p = document.createElement('p'); p.textContent = paragraph; textBox.appendChild(p); });
    document.getElementById('story-oath').classList.toggle('hidden', storyIndex !== storyPages.length - 1);
    document.getElementById('story-prev').disabled = storyIndex === 0;
    document.getElementById('story-next').textContent = storyIndex === storyPages.length - 1 ? '⚓ ¡Levar anclas!' : 'Siguiente ➜';
}
function previousStoryPage() { if (storyIndex > 0) { storyIndex--; renderStoryPage(); } }
function nextStoryPage() { if (storyIndex < storyPages.length - 1) { storyIndex++; renderStoryPage(); } else skipStory(); }
function skipStory() { showScreen('screen-server'); }

function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    document.getElementById(screenId).classList.remove('hidden');
}

function selectServer(server) { selectedServer = server; difficultyLevel = 1; showScreen('screen-mode'); }
function selectDifficulty(level) { difficultyLevel = level; showScreen('screen-mode'); }
function selectGameMode(mode) {
    gameMode = mode;
    showScreen(mode === 'solitario' ? 'screen-setup-solo' : 'screen-setup');
}

function startSoloGame(e) {
    e.preventDefault();
    const input = document.getElementById('player-name').value.trim();
    if (!input) return alert("Ingresa tu nombre de navegante para firmar la bitácora.");
    playerName = input;
    maxRounds = Infinity;
    questionType = document.getElementById('question-type-solo').value;
    resetStats();
    showScreen('screen-game');
    loadNextQuestion();
}

function startGame(e) {
    e.preventDefault();
    const t1 = document.getElementById('team1-name').value.trim();
    const t2 = document.getElementById('team2-name').value.trim();
    if (!t1 || !t2) return alert("Ingresa el nombre de ambos galeones.");
    if (t1.toLowerCase() === t2.toLowerCase()) return alert("Los galeones deben tener nombres distintos.");
    team1Name = t1;
    team2Name = t2;
    maxRounds = parseInt(document.getElementById('total-rounds').value, 10);
    questionType = document.getElementById('question-type').value;
    resetStats();
    showScreen('screen-game');
    loadNextQuestion();
}

function resetStats() {
    bags={}; islandBag=[]; ended=false; answered=false;
    scoreTeam1 = 0; scoreTeam2 = 0; soloCorrect = 0; soloTotal = 0;
    currentTurn = 1; currentRound = 1;
    for (let k in serverStats) { serverStats[k].correct = 0; serverStats[k].total = 0; }
}

function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

/* Motor anterior conservado (v1).
// 3. GENERADOR DE RETOS DE POTENCIACIÓN Y RADICACIÓN

// Oculta todos los contenedores de preguntas
function hideAllQuestionContainers() {
    document.getElementById('options-container').classList.add('hidden');
    document.getElementById('direct-input-container').classList.add('hidden');
    document.getElementById('drag-game-container').classList.add('hidden');
    document.getElementById('cable-game-container').classList.add('hidden');
    document.getElementById('sequence-game-container').classList.add('hidden');
}

// Modificación del despachador loadNextQuestion
function loadNextQuestion() {
    if (gameMode !== 'solitario' && currentRound - 1 >= maxRounds) return endGame();

    document.getElementById('btn-next').classList.add('hidden');
    document.getElementById('feedback').innerText = '';
    hideAllQuestionContainers();

    currentActiveServer = selectedServer === 'root'
        ? ['isla1', 'isla2', 'isla3'][Math.floor(Math.random() * 3)]
        : selectedServer;

    // Selección aleatoria de tipo de mecánica
    const availableMechanics = ['standard', 'drag', 'cable', 'sequence'];
    const chosenMechanic = (questionType === 'mixed') 
        ? availableMechanics[Math.floor(Math.random() * availableMechanics.length)] 
        : 'standard';

    if (chosenMechanic === 'drag') {
        renderDragGame();
    } else if (chosenMechanic === 'cable') {
        renderCableGame();
    } else if (chosenMechanic === 'sequence') {
        renderSequenceGame();
    } else {
        renderStandardGame();
    }

    updateUI();
}

// --- 1. JUEGO ESTÁNDAR (Opción Múltiple / Directa) ---
function renderStandardGame() {
    let challenge;
    if (currentActiveServer === 'isla1') challenge = generateIsla1Challenge();
    else if (currentActiveServer === 'isla2') challenge = generateIsla2Challenge();
    else challenge = generateIsla3Challenge();

    document.getElementById('challenge-instruction').innerText = challenge.instruction;
    document.getElementById('hack-display').innerHTML = `<div style="font-size: 1.8rem; color: #f39c12;">${challenge.display}</div>`;
    correctAnswer = challenge.correct;

    const optGrid = document.getElementById('options-container');
    const dirContainer = document.getElementById('direct-input-container');

    if (questionType === 'direct' || (questionType === 'mixed' && Math.random() < 0.5)) {
        dirContainer.classList.remove('hidden');
        const input = document.getElementById('direct-answer');
        const submitBtn = document.getElementById('btn-submit-answer');
        input.value = ''; input.disabled = false; submitBtn.disabled = false; input.focus();
    } else {
        optGrid.classList.remove('hidden');
        optGrid.innerHTML = '';
        challenge.options.forEach(opt => {
            const btn = document.createElement('button');
            btn.innerText = opt;
            btn.onclick = () => checkAnswer(opt);
            optGrid.appendChild(btn);
        });
    }
}

// --- 2. DRAG & DROP DE COORDENADAS / EXPONENTES ---
function renderDragGame() {
    document.getElementById('challenge-instruction').innerText = "⚓ NAVEGACIÓN PRECISA: Arrastra la potencia hacia la simplificación correspondiente.";
    document.getElementById('hack-display').innerHTML = `<div style="font-size: 1.2rem; color: #f39c12;">Arrastra la cápsula al contenedor correcto</div>`;
    document.getElementById('drag-game-container').classList.remove('hidden');

    const sourceBox = document.getElementById('drag-source-container');
    const targetsBox = document.getElementById('drag-targets-container');
    sourceBox.innerHTML = ''; targetsBox.innerHTML = '';

    const base = Math.floor(Math.random() * 3) + 2;
    const exp1 = Math.floor(Math.random() * 3) + 1;
    const exp2 = Math.floor(Math.random() * 3) + 1;
    const correctVal = Math.pow(base, exp1 + exp2);

    const targetData = [
        { label: `${base}^${exp1 + exp2} (${correctVal})`, isCorrect: true },
        { label: `${base}^${exp1 * exp2}`, isCorrect: false },
        { label: `${base}^${exp1 - exp2}`, isCorrect: false },
        { label: `${base * (exp1 + exp2)}`, isCorrect: false }
    ];

    // Elemento arrastrable
    const dragItem = document.createElement('div');
    dragItem.className = 'drag-item';
    dragItem.draggable = true;
    dragItem.innerText = `${base}^${exp1} × ${base}^${exp2}`;
    dragItem.ondragstart = (e) => e.dataTransfer.setData('text/plain', 'dragged-item');
    sourceBox.appendChild(dragItem);

    // Contenedores destino
    shuffleArray(targetData).forEach(target => {
        const targetDiv = document.createElement('div');
        targetDiv.className = 'drag-target';
        targetDiv.innerHTML = `<span>Contenedor</span><strong>${target.label}</strong>`;
        
        targetDiv.ondragover = (e) => { e.preventDefault(); targetDiv.classList.add('drag-over'); };
        targetDiv.ondragleave = () => targetDiv.classList.remove('drag-over');
        targetDiv.ondrop = (e) => {
            e.preventDefault();
            targetDiv.classList.remove('drag-over');
            processResult(target.isCorrect);
        };
        targetsBox.appendChild(targetDiv);
    });
}

// --- 3. TRAZO Y CONEXIÓN DE LÍNEAS NÁUTICAS ---
// Banco global de parejas para la conexión de rutas marinas
// Bancos ampliados con alta diversidad por Isla
const CABLE_BANKS = {
    isla1: [
        // Reglas de potencias algebraicas y numéricas
        { left: "x^a × x^b", right: "x^(a+b)" },
        { left: "x^a ÷ x^b", right: "x^(a-b)" },
        { left: "(x^a)^b", right: "x^(a·b)" },
        { left: "x^0", right: "1" },
        { left: "(x · y)^a", right: "x^a · y^a" },
        { left: "(x / y)^a", right: "x^a / y^a" },
        { left: "2^3 × 2^2", right: "2^5 (32)" },
        { left: "3^5 ÷ 3^3", right: "3^2 (9)" },
        { left: "(2^2)^3", right: "2^6 (64)" },
        { left: "5^0 + 2^3", right: "9" },
        { left: "10^4 ÷ 10^2", right: "100" },
        { left: "a^7 × a^(-2)", right: "a^5" }
    ],
    isla2: [
        // Exponentes negativos, fracciones e inversos
        { left: "x^(-a)", right: "1 / x^a" },
        { left: "(a/b)^(-1)", right: "b / a" },
        { left: "(a/b)^(-n)", right: "(b/a)^n" },
        { left: "2^(-2)", right: "1 / 4" },
        { left: "3^(-1)", right: "1 / 3" },
        { left: "5^(-2)", right: "1 / 25" },
        { left: "(1/3)^(-2)", right: "9" },
        { left: "(2/5)^(-1)", right: "5 / 2" },
        { left: "(1/2)^(-4)", right: "16" },
        { left: "x^(-3) · x^5", right: "x^2" },
        { left: "4^(-1) + 2^(-1)", right: "3 / 4" },
        { left: "10^(-3)", right: "0.001" }
    ],
    isla3: [
        // Radicación, exponentes fraccionarios y cancelación
        { left: "a√x", right: "x^(1/a)" },
        { left: "a√(x^b)", right: "x^(b/a)" },
        { left: "a√(x^a)", right: "x" },
        { left: "√(16)", right: "4" },
        { left: "3√(27)", right: "3" },
        { left: "4√(16)", right: "2" },
        { left: "x^(1/2)", right: "√x" },
        { left: "x^(2/3)", right: "3√(x^2)" },
        { left: "√(x^6)", right: "x^3" },
        { left: "3√(x^9)", right: "x^3" },
        { left: "√(25 · 4)", right: "10" },
        { left: "3√(-8)", right: "-2" }
    ]
};

// --- 3. TRAZO Y CONEXIÓN DE LÍNEAS NÁUTICAS (CON PAREJAS ALEATORIAS) ---
function renderCableGame() {
    document.getElementById('challenge-instruction').innerText = "🗺️ RUTAS MARÍTIMAS: Conecta cada regla con su desarrollo algebraico correcto.";
    document.getElementById('hack-display').innerHTML = `<div style="font-size: 1.1rem; color: #f39c12;">Selecciona un nodo de la izquierda y conéctalo con el de la derecha</div>`;
    document.getElementById('cable-game-container').classList.remove('hidden');

    // 1. Obtener el banco según la isla actual (o combinar todos si es 'root' / Tesoro del Calamar)
    let availablePairs = [];
    if (currentActiveServer === 'root') {
        availablePairs = [...CABLE_BANKS.isla1, ...CABLE_BANKS.isla2, ...CABLE_BANKS.isla3];
    } else {
        availablePairs = CABLE_BANKS[currentActiveServer] || CABLE_BANKS.isla1;
    }

    // 2. Desordenar y tomar 3 parejas al azar para este intento
    const selectedPairs = shuffleArray([...availablePairs])
        .slice(0, 3)
        .map((pair, index) => ({ id: index + 1, left: pair.left, right: pair.right }));

    cableState = { 
        selectedLeft: null, 
        matches: [], 
        pairs: selectedPairs
    };

    const leftCol = document.getElementById('cable-left-col');
    const rightCol = document.getElementById('cable-right-col');
    const svg = document.getElementById('cable-svg-canvas');
    leftCol.innerHTML = ''; rightCol.innerHTML = ''; svg.innerHTML = '';

    // 3. Mezclar la columna derecha independientemente
    const shuffledRight = shuffleArray([...cableState.pairs]);

    cableState.pairs.forEach(pair => {
        const leftNode = document.createElement('div');
        leftNode.className = 'cable-node';
        leftNode.innerText = pair.left;
        leftNode.dataset.id = pair.id;
        leftNode.onclick = () => selectCableNode('left', pair.id, leftNode);
        leftCol.appendChild(leftNode);
    });

    shuffledRight.forEach(pair => {
        const rightNode = document.createElement('div');
        rightNode.className = 'cable-node';
        rightNode.innerText = pair.right;
        rightNode.dataset.id = pair.id;
        rightNode.onclick = () => selectCableNode('right', pair.id, rightNode);
        rightCol.appendChild(rightNode);
    });
}


*/
// v2.0 — motor matemático independiente de la presentación
const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1)), pick=a=>a[rnd(0,a.length-1)], gcd=(a,b)=>b?gcd(b,a%b):a;
const pow=(a,b)=>`${a}^{${b}}`, frac=(a,b)=>`\\frac{${a}}{${b}}`, root=(k,r)=>`\\sqrt${k===2?'':`[${k}]`}{${r}}`, mul=(a,b)=>`${a}\\cdot ${b}`;
const families={isla1:8,isla2:9,isla3:7};
let bags={}, islandBag=[], activeChallenge, answered=false, ended=false;
function nextFamily(island){if(!bags[island]?.length)bags[island]=shuffleArray(Array.from({length:families[island]},(_,i)=>i+1));return bags[island].pop();}
function generate(island,id){let a=rnd(2,10),m=rnd(2,8),n=rnd(2,8),p=rnd(2,8),q=-rnd(1,8),k=rnd(2,5),b=rnd(2,12);let kind='power',question,answer,instruction='Reduce a una sola potencia de la base original.',index=k;
const num=(expr,v)=>{kind='number';question=expr;answer=[v];instruction='Calcula el resultado.';};
const power=(expr,base,e,ins)=>{question=expr;answer=[base,e];if(ins)instruction=ins;};
if(island==='isla1')switch(id){
case 1:{let g=Math.random()<.5,e=rnd(2,4);num(pow(g?`(-${a})`:`-${a}`,e),g?(-a)**e:-(a**e));break;}
case 2:case 3:{a=pick([-1,1])*rnd(1,12);num(pow(a<0?`(${a})`:a,id-2),id===2?1:a);break;}
case 4:power(mul(pow(a,m),pow(a,n)),a,m+n);break;
case 5:m=n+rnd(1,6);power(frac(pow(a,m),pow(a,n)),a,m-n);break;
case 6: m=rnd(2,5);n=rnd(2,5);power(pow(`(${pow(a,m)})`,n),a,m*n);break;
case 7:power(mul(pow(a,m),pow(b,m)),a*b,m,'Reduce a una potencia multiplicando las bases y conservando el exponente.');break;
case 8:power(frac(pow(a*b,m),pow(b,m)),a,m,'Reduce a una potencia dividiendo las bases y conservando el exponente.');break;
}
if(island==='isla2')switch(id){
case 1:kind='fraction';question=pow(a,-m);answer=[1,a,m];instruction='Expresa como fracción con numerador 1 y potencia positiva en el denominador.';break;
case 2:power(frac(1,pow(a,m)),a,-m,'Expresa como potencia de la misma base con exponente negativo.');break;
case 3:m=pick([-1,1])*m;power(pow(a,m),a,-m,'Escribe el inverso multiplicativo como potencia de la misma base.');break;
case 4:num(mul(pow(a,m),pow(a,-m)),1);break;
case 5:m=pick([-1,1])*m;num(`${mul(pow(a,m),pow(a,'\\square'))}=1`,-m);instruction='Determina el exponente faltante.';break;
case 6:power(frac(pow(a,m),pow(a,m+n)),a,-n);break;
case 7:if(Math.random()<.5)power(frac(mul(pow(a,m),pow(a,n)),pow(a,p)),a,m+n-p);else power(frac(pow(a,m),mul(pow(a,n),pow(a,p))),a,m-n-p);break;
case 8:if(Math.random()<.5)power(pow(`\\left(${frac(pow(a,m),pow(a,n))}\\right)`,p),a,(m-n)*p);else power(pow(`(${mul(pow(a,m),pow(a,n))})`,p),a,(m+n)*p);break;
case 9:if(Math.random()<.5)power(mul(pow(`\\left[${frac(pow(a,m),pow(a,n))}\\right]`,p),pow(a,q)),a,(m-n)*p+q);else power(mul(frac(pow(`(${pow(a,m)})`,n),pow(a,p)),pow(a,q)),a,m*n-p+q);break;
}
if(island==='isla3')switch(id){
case 1:a=rnd(2,Math.floor(1000**(1/k)+1e-9));num(root(k,a**k),a);break;
case 2:num(root(k,pow(a,k)),a);break;
case 3:num(pow(`(${root(k,a)})`,k),a);break;
case 4:p=rnd(2,3);num(root(k,pow(a,k*p)),a**p);break;
case 5:{let pairs=[];for(let c=2;c<=5;c++)for(let r=2;r<=20;r++)if(c**k*r<=1000&&![2,3,5,7,11,13,17,19].some(t=>r%(t**k)===0))pairs.push([c,r]);let [c,r]=pick(pairs);kind='root';question=root(k,c**k*r);answer=[c,r];instruction='Simplifica completamente el radical.';break;}
case 6:case 7:m=pick([1,2,3,4,5].filter(x=>gcd(x,k)===1));kind=id===6?'rational':'toRoot';question=id===6?root(k,pow(a,m)):pow(a,frac(m,k));answer=id===6?[a,m,k]:[k,a,m];instruction=id===6?'Expresa como potencia con exponente fraccionario irreducible.':'Expresa como radical conservando la base y la fracción original.';break;
}
return {island,id,kind,question,answer,instruction,index,operands:[a,m,n,p,q,b],complex:island==='isla2'&&id>=7};}
function notation(c,v=c.answer){switch(c.kind){case 'number':return String(v[0]);case 'power':return pow(v[0],v[1]);case 'fraction':return frac(v[0],pow(v[1],v[2]));case 'root':return `${v[0]}${root(c.index,v[1])}`;case 'rational':return pow(v[0],frac(v[1],v[2]));case 'toRoot':return root(v[0],pow(v[1],v[2]));}}
// Exact canonical value via prime exponent vectors (positive rational powers).
function valueKey(c,v){if(c.kind==='number')return `N:${v[0]}`;let terms;switch(c.kind){case 'power':terms=[[v[0],v[1],1]];break;case 'fraction':terms=[[v[0],1,1],[v[1],-v[2],1]];break;case 'root':terms=[[v[0],1,1],[v[1],1,c.index]];break;case 'rational':terms=[[v[0],v[1],v[2]]];break;case 'toRoot':terms=[[v[1],v[2],v[0]]];break;}let factors={};for(let [b,e,d] of terms){if(b<1||d<1)return 'invalid';for(let p=2;p<=b;p++){while(b%p===0){b/=p;let [n,t]=factors[p]||[0,1];let nn=n*d+e*t,dd=t*d,g=gcd(Math.abs(nn),dd);factors[p]=[nn/g,dd/g];}}}return Object.entries(factors).filter(([p,[n,d]])=>n!==0).map(([p,[n,d]])=>`${p}:${n}/${d}`).join(',')||'one';}
function options(c){let out=[c.answer],seen=new Set([valueKey(c,c.answer)]),v=c.answer;let candidates=[];const add=(i,x)=>{let t=[...v];t[i]=x;candidates.push(t);};
if(c.kind==='number'){add(0,-v[0]);add(0,v[0]+1);add(0,v[0]-1);add(0,v[0]*2);}else if(c.kind==='power'){let [a,m,n,p,q,b]=c.operands;if(c.island==='isla1'){if(c.id===4){add(1,m*n);add(1,m-n);}if(c.id===5){add(1,m+n);add(1,m*n);}if(c.id===6){add(1,m+n);add(1,m-n);}if(c.id===7){add(0,a+b);add(1,m*2);}if(c.id===8){add(0,a*b);add(1,m*2);}}if(c.complex){add(1,v[1]-q);add(1,v[1]-2*q);}add(1,-v[1]);add(1,v[1]+1);add(1,v[1]-1);add(1,v[1]*2);}else if(c.kind==='fraction'){add(2,v[2]+1);add(2,Math.max(1,v[2]-1));add(1,v[1]+1);}else if(c.kind==='root'){add(0,v[0]+1);add(1,v[1]+1);add(0,v[0]**c.index);}else if(c.kind==='rational'){add(1,v[2]);add(2,v[1]);add(1,v[1]+1);}else{add(0,v[2]);add(2,v[0]);add(2,v[2]+1);}
for(let i=1;i<=12;i++)add(c.kind==='number'?0:c.kind==='power'?1:c.kind==='fraction'?2:c.kind==='root'?1:c.kind==='rational'?1:2,v[c.kind==='number'?0:c.kind==='power'?1:c.kind==='fraction'?2:c.kind==='root'?1:c.kind==='rational'?1:2]+i);
for(let t of candidates){if(c.kind!=='number'&&c.kind!=='power'&&t.some(x=>x<1))continue;let key=valueKey(c,t);if(key==='invalid'||seen.has(key))continue;seen.add(key);out.push(t);if(out.length===4)break;}return shuffleArray(out);}
const $=id=>document.getElementById(id);
function renderMath(el,tex){try{if(window.katex){window.katex.render(tex,el,{throwOnError:true,trust:false});return;}}catch(e){}el.textContent=tex.replace(/\\cdot/g,' × ').replace(/\\left|\\right/g,'').replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g,'($1)/($2)').replace(/\\sqrt/g,'√').replace(/\\square/g,'□');}
function showChallenge(c){$('challenge-instruction').textContent=c.instruction;renderMath($('hack-display'),c.question);correctAnswer=notation(c);}
function hideAllQuestionContainers(){for(let id of ['options-container','structured-container','drag-game-container','cable-game-container'])$(id).classList.add('hidden');}
function loadNextQuestion(){if(ended || (!$('btn-next').classList.contains('hidden') && !answered))return;if(gameMode!=='solitario'&&currentRound-1>=maxRounds)return endGame();answered=false;$('btn-next').classList.add('hidden');$('feedback').textContent='';hideAllQuestionContainers();if(selectedServer==='root'){if(!islandBag.length)islandBag=shuffleArray(['isla1','isla2','isla3']);currentActiveServer=islandBag.pop();}else currentActiveServer=selectedServer;activeChallenge=generate(currentActiveServer,nextFamily(currentActiveServer));let c=activeChallenge;let mode=questionType==='mixed'?pick(c.complex?['multiple','direct']:['multiple','direct','drag','cable']):questionType;showChallenge(c);if(mode==='direct')renderStructured(c);else if(mode==='drag')renderDragV2(c);else if(mode==='cable')renderCableV2(c);else renderMultiple(c);updateUI();}
function renderMultiple(c){let box=$('options-container');box.replaceChildren();box.classList.remove('hidden');for(let v of options(c)){let btn=document.createElement('button');renderMath(btn,notation(c,v));btn.onclick=()=>processResult(v.every((x,i)=>x===c.answer[i]));box.append(btn);}}
function renderStructured(c){let box=$('structured-container');box.classList.remove('hidden');let fields=$('structured-fields');fields.replaceChildren();let inputs=[];function field(i,label,signed=false){let e=document.createElement('input');e.type='text';e.inputMode='numeric';e.autocomplete='off';e.maxLength=8;e.placeholder='?';e.setAttribute('aria-label',label);e.oninput=()=>{e.value=e.value.replace(/−/g,'-').replace(signed?/[^0-9-]/g:/[^0-9]/g,'').replace(/(?!^)-/g,'');update();};inputs[i]=e;if(signed){let sign=document.createElement('button');sign.type='button';sign.className='nav-sign';sign.textContent='±';sign.setAttribute('aria-label','Cambiar signo');sign.onclick=()=>{e.value=e.value.startsWith('-')?e.value.slice(1):'-'+e.value;update();};return wrap('nav-signed',e,sign);}return e;}function wrap(cls,...nodes){let e=document.createElement('span');e.className=cls;e.append(...nodes);return e;}const P=(a,b)=>wrap('nav-power',a,wrap('nav-exp',b)), F=(a,b)=>wrap('nav-frac',wrap('nav-num',a),b), R=(i,r)=>wrap('nav-root',wrap('nav-index',i),wrap('nav-rootmark','√'),wrap('nav-radicand',r));let labels;
switch(c.kind){case 'number':fields.append(field(0,'Resultado',true));labels='Resultado';break;case 'power':fields.append(P(field(0,'Base'),field(1,'Exponente',true)));labels='Base · Exponente';break;case 'fraction':fields.append(F(field(0,'Numerador'),P(field(1,'Base'),field(2,'Exponente'))));labels='Numerador · Base · Exponente';break;case 'root':fields.append(field(0,'Coeficiente'),R(c.index===2?'':String(c.index),field(1,'Radicando')));labels='Coeficiente · Radicando';break;case 'rational':fields.append(P(field(0,'Base'),F(field(1,'Numerador'),field(2,'Denominador'))));labels='Base · Numerador · Denominador';break;case 'toRoot':fields.append(R(field(0,'Índice'),P(field(1,'Base'),field(2,'Exponente'))));labels='Índice · Base · Exponente';break;}
$('structured-labels').textContent=labels;function update(){let v=inputs.map(e=>/^-?\d+$/.test(e.value)?String(Number(e.value)):'\\square');renderMath($('structured-preview'),notation(c,v));$('structured-submit').disabled=!inputs.every(e=>/^-?\d+$/.test(e.value));}box.onsubmit=e=>{e.preventDefault();if(!$('structured-submit').disabled)processResult(inputs.every((e,i)=>Number(e.value)===c.answer[i]));};update();}
function renderDragV2(c) {
    $('drag-game-container').classList.remove('hidden');
    $('challenge-instruction').textContent = c.instruction + ' Arrastra la cápsula o toca directamente el destino.';
    $('hack-display').textContent = '⚓ Navegación precisa';
    const source = $('drag-source-container'), targets = $('drag-targets-container');
    source.replaceChildren(); targets.replaceChildren();
    const item = document.createElement('button');
    item.type = 'button'; item.className = 'drag-item'; item.draggable = true;
    renderMath(item, c.question);
    let dragging = false;
    const clearHighlight = () => targets.querySelectorAll('.drag-over').forEach(t => t.classList.remove('drag-over'));
    item.onclick = () => { if (!answered && !ended) item.classList.toggle('nav-selected'); };
    item.ondragstart = e => {
        if (answered || ended) { e.preventDefault(); return; }
        dragging = true;
        e.dataTransfer.setData('text/plain', 'nav');
        e.dataTransfer.effectAllowed = 'move';
        item.classList.add('nav-selected');
    };
    item.ondragend = () => { dragging = false; clearHighlight(); item.classList.remove('nav-selected'); };
    source.append(item);
    for (const v of options(c)) {
        const t = document.createElement('button');
        t.type = 'button'; t.className = 'drag-target'; renderMath(t, notation(c,v));
        const finish = () => {
            if (answered || ended || !t.isConnected) return;
            dragging = false; clearHighlight(); item.classList.remove('nav-selected');
            processResult(v.every((x,i) => x === c.answer[i]));
        };
        t.onclick = finish;
        t.ondragenter = t.ondragover = e => {
            if (!dragging || answered || ended) return;
            e.preventDefault(); e.dataTransfer.dropEffect = 'move';
            clearHighlight(); t.classList.add('drag-over');
        };
        t.ondragleave = e => {
            if (e.relatedTarget && t.contains(e.relatedTarget)) return;
            t.classList.remove('drag-over');
        };
        t.ondrop = e => { e.preventDefault(); if (dragging) finish(); };
        targets.append(t);
    }
}
function renderCableV2(c){let pairs=[c],keys=new Set([valueKey(c,c.answer)]);for(let i=0;i<150&&pairs.length<3;i++){let x=generate(c.island,c.id),key=valueKey(x,x.answer);if(!keys.has(key)){keys.add(key);pairs.push(x);}}if(pairs.length<3){renderMultiple(c);return;}$('cable-game-container').classList.remove('hidden');$('challenge-instruction').textContent=c.instruction+' Conecta las tres parejas.';$('hack-display').textContent='🗺️ Rutas marítimas';correctAnswer=pairs.map(x=>`${x.question}\\;\\to\\;${notation(x)}`).join('\\quad ');let left=$('cable-left-col'),right=$('cable-right-col');left.replaceChildren();right.replaceChildren();$('cable-svg-canvas').replaceChildren();cableState={selectedLeft:null,matches:[],pairs};function node(x,i,side){let e=document.createElement('button');e.className='cable-node';renderMath(e,side==='left'?x.question:notation(x));e.onclick=()=>selectCableNode(side,i,e);return e;}pairs.forEach((x,i)=>left.append(node(x,i,'left')));shuffleArray(pairs.map((x,i)=>i)).forEach(i=>right.append(node(pairs[i],i,'right')));}

function selectCableNode(side, id, element) {
    if (answered || ended || element.classList.contains('matched')) return;

    if (side === 'left') {
        document.querySelectorAll('#cable-left-col .cable-node').forEach(n => n.classList.remove('selected'));
        element.classList.add('selected');
        cableState.selectedLeft = { id, element };
    } else if (side === 'right' && cableState.selectedLeft) {
        const leftEl = cableState.selectedLeft.element;
        const rightEl = element;

        if (cableState.selectedLeft.id === id) {
            // Conexión Correcta: Dibujar línea verde y marcar nodos
            leftEl.classList.remove('selected');
            leftEl.classList.add('matched');
            rightEl.classList.add('matched');
            
            drawCableLine(leftEl, rightEl, true);
            cableState.matches.push(id);
            cableState.selectedLeft = null;

            if (cableState.matches.length === cableState.pairs.length) {
                processResult(true);
            }
        } else {
            // Conexión Incorrecta: Dibujar línea de error temporal y procesar fallo
            drawCableLine(leftEl, rightEl, false);
            processResult(false);
        }
    }
}

// Función encargada de calcular posiciones exactas y agregar el elemento <line> al SVG
function drawCableLine(fromNode, toNode, isCorrect) {
    const svg = document.getElementById('cable-svg-canvas');
    const containerRect = document.getElementById('cable-game-container').getBoundingClientRect();
    
    const fromRect = fromNode.getBoundingClientRect();
    const toRect = toNode.getBoundingClientRect();

    // Cálculo del punto central derecho del nodo izquierdo
    const x1 = fromRect.right - containerRect.left;
    const y1 = fromRect.top + (fromRect.height / 2) - containerRect.top;

    // Cálculo del punto central izquierdo del nodo derecho
    const x2 = toRect.left - containerRect.left;
    const y2 = toRect.top + (toRect.height / 2) - containerRect.top;

    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', x1);
    line.setAttribute('y1', y1);
    line.setAttribute('x2', x2);
    line.setAttribute('y2', y2);
    line.setAttribute('class', isCorrect ? 'cable-line correct' : 'cable-line');

    svg.appendChild(line);
}

/* Mecánicas y generadores anteriores deshabilitados.
// --- 4. SECUENCIA DE PASOS DE NAVEGACIÓN ---
const SEQUENCE_BANKS = {
    isla1: [
        {
            display: "Expresión: (2^3 × 2^2)^2",
            steps: [
                "Sumar exponentes dentro del paréntesis: 2^(3+2) = 2^5",
                "Aplicar regla de potencia de una potencia: (2^5)^2",
                "Multiplicar los exponentes: 2^(5×2) = 2^10",
                "Evaluar la potencia final: 1024"
            ]
        },
        {
            display: "Expresión: (3^5 ÷ 3^2) × 3^1",
            steps: [
                "Restar exponentes en la división interna: 3^(5-2) = 3^3",
                "Expresar el producto resultante: 3^3 × 3^1",
                "Sumar exponentes de igual base: 3^(3+1) = 3^4",
                "Evaluar la potencia resultante: 81"
            ]
        },
        {
            display: "Expresión: (4^2 × 4^0)^2",
            steps: [
                "Aplicar la regla del exponente cero: 4^0 = 1",
                "Simplificar el producto dentro del paréntesis: 4^2 × 1 = 4^2",
                "Aplicar la potencia de potencia: (4^2)^2 = 4^4",
                "Calcular el resultado numérico: 256"
            ]
        }
    ],
    isla2: [
        {
            display: "Expresión: (2/3)^(-2)",
            steps: [
                "Identificar el exponente negativo en la base fraccionaria",
                "Invertir la fracción para cambiar el signo: (3/2)^2",
                "Distribuir el exponente al numerador y denominador: 3^2 / 2^2",
                "Calcular la fracción final: 9/4"
            ]
        },
        {
            display: "Expresión: 5^(-1) + 2^(-1)",
            steps: [
                "Convertir los exponentes negativos a fracciones: 1/5 + 1/2",
                "Buscar un denominador común para las fracciones: 10",
                "Convertir a fracciones equivalentes: 2/10 + 5/10",
                "Sumar los numeradores resultantes: 7/10"
            ]
        },
        {
            display: "Expresión: (x^(-3) × x^5)^(-1)",
            steps: [
                "Sumar exponentes dentro del paréntesis: x^(-3+5) = x^2",
                "Escribir la expresión simplificada: (x^2)^(-1)",
                "Multiplicar exponentes: x^(2 × -1) = x^(-2)",
                "Expresar con exponente positivo: 1 / x^2"
            ]
        }
    ],
    isla3: [
        {
            display: "Expresión: √(16 × 9)",
            steps: [
                "Aplicar la propiedad distributiva de la raíz: √16 × √9",
                "Calcular la raíz del primer factor: √16 = 4",
                "Calcular la raíz del segundo factor: √9 = 3",
                "Multiplicar los valores obtenidos: 4 × 3 = 12"
            ]
        },
        {
            display: "Expresión: 3√(8^2)",
            steps: [
                "Expresar la raíz como exponente fraccionario: 8^(2/3)",
                "Escribir la base como potencia de 2: (2^3)^(2/3)",
                "Multiplicar exponentes cancelando el 3: 2^(3 × 2/3) = 2^2",
                "Obtener el valor final: 4"
            ]
        },
        {
            display: "Expresión: √(x^8) ÷ 3√(x^6)",
            steps: [
                "Convertir la primera raíz a potencia: x^(8/2) = x^4",
                "Convertir la segunda raíz a potencia: x^(6/3) = x^2",
                "Plantear la división de potencias: x^4 ÷ x^2",
                "Restar los exponentes: x^(4-2) = x^2"
            ]
        }
    ]
};

function renderSequenceGame() {
    document.getElementById('challenge-instruction').innerText = "📜 ORDEN EN CUBIERTA: Ordena correctamente los pasos para resolver la expresión.";
    document.getElementById('sequence-game-container').classList.remove('hidden');

    // 1. Obtener el banco según la isla actual (o combinar todos si es 'root')
    let availableSequences = [];
    if (currentActiveServer === 'root') {
        availableSequences = [...SEQUENCE_BANKS.isla1, ...SEQUENCE_BANKS.isla2, ...SEQUENCE_BANKS.isla3];
    } else {
        availableSequences = SEQUENCE_BANKS[currentActiveServer] || SEQUENCE_BANKS.isla1;
    }

    // 2. Seleccionar un ejercicio al azar
    const selectedExercise = availableSequences[Math.floor(Math.random() * availableSequences.length)];

    // 3. Renderizar el enunciado de la pregunta
    document.getElementById('hack-display').innerHTML = `<div style="font-size: 1.2rem; color: #f39c12;">${selectedExercise.display}</div>`;

    // 4. Guardar la secuencia correcta original (sin números estáticos)
    sequenceExpectedOrder = [...selectedExercise.steps];

    // 5. Desordenar para la interfaz del usuario
    currentSequenceOrder = shuffleArray([...sequenceExpectedOrder]);
    
    // Evitar que por azar el shuffle devuelva el orden correcto desde el inicio
    while (JSON.stringify(currentSequenceOrder) === JSON.stringify(sequenceExpectedOrder)) {
        currentSequenceOrder = shuffleArray([...sequenceExpectedOrder]);
    }

    updateSequenceUI();
}

function updateSequenceUI() {
    const list = document.getElementById('sequence-list');
    list.innerHTML = '';
    currentSequenceOrder.forEach((step, idx) => {
        const li = document.createElement('li');
        li.className = 'sequence-item';
        li.innerHTML = `
            <span>${step}</span>
            <div class="sequence-controls">
                <button onclick="moveSequence(${idx}, -1)">⬆</button>
                <button onclick="moveSequence(${idx}, 1)">⬇</button>
            </div>
        `;
        list.appendChild(li);
    });
}

function moveSequence(index, direction) {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= currentSequenceOrder.length) return;
    const temp = currentSequenceOrder[index];
    currentSequenceOrder[index] = currentSequenceOrder[newIndex];
    currentSequenceOrder[newIndex] = temp;
    updateSequenceUI();
}

function checkSequenceAnswer() {
    const isCorrect = JSON.stringify(currentSequenceOrder) === JSON.stringify(sequenceExpectedOrder);
    processResult(isCorrect);
}



// --- ISLA 1: Potenciación y Reglas ---
function generateIsla1Challenge() {
    const isMult = Math.random() < 0.5;
    const base = Math.floor(Math.random() * 4) + 2; 
    const exp1 = Math.floor(Math.random() * 4) + 1;
    const exp2 = Math.floor(Math.random() * 4) + 1;

    if (isMult) {
        const expAns = exp1 + exp2;
        const valAns = Math.pow(base, expAns);
        const ansStr = `${valAns}`;
        let options = new Set([ansStr, `${Math.pow(base, exp1 * exp2)}`, `${Math.pow(base, exp1)}`, `${valAns + base}`]);
        return {
            instruction: `💨 VIENTO EN POPA: Multiplica potencias de igual base para desplegar las velas.`,
            display: `${base}<sup>${exp1}</sup> × ${base}<sup>${exp2}</sup> = ?`,
            correct: ansStr,
            options: shuffleArray(Array.from(options))
        };
    } else {
        const bigExp = Math.max(exp1, exp2) + Math.min(exp1, exp2);
        const smallExp = Math.min(exp1, exp2);
        const expAns = bigExp - smallExp;
        const valAns = Math.pow(base, expAns);
        const ansStr = `${valAns}`;
        let options = new Set([ansStr, `${Math.pow(base, bigExp + smallExp)}`, `${expAns}`, `${valAns + 2}`]);
        return {
            instruction: `💨 NAVEGACIÓN EN CORRIENTE: Divide potencias de igual base.`,
            display: `${base}<sup>${bigExp}</sup> ÷ ${base}<sup>${smallExp}</sup> = ?`,
            correct: ansStr,
            options: shuffleArray(Array.from(options))
        };
    }
}

// --- ISLA 2: Exponentes Negativos e Inverso ---
function generateIsla2Challenge() {
    const base = Math.floor(Math.random() * 5) + 2;
    const exp = Math.floor(Math.random() * 3) + 1;
    const ansFrac = `1/${Math.pow(base, exp)}`;

    let options = new Set([
        ansFrac,
        `-${Math.pow(base, exp)}`,
        `1/${base * exp}`,
        `${Math.pow(base, exp)}`
    ]);

    return {
        instruction: `🌀 EL REMOLINO DEL INVERSO: Convierte el exponente negativo a su equivalente positivo (Inverso multiplicativo).`,
        display: `${base}<sup>-${exp}</sup> = ?`,
        correct: ansFrac,
        options: shuffleArray(Array.from(options))
    };
}

// --- ISLA 3: Radicación y Cancelación ---
function generateIsla3Challenge() {
    const isCancel = Math.random() < 0.5;
    const base = Math.floor(Math.random() * 9) + 2;

    if (isCancel) {
        const power = Math.floor(Math.random() * 4) + 2;
        const ansStr = `${base}`;
        let options = new Set([ansStr, `${Math.pow(base, 2)}`, `${base * power}`, `${base + power}`]);
        return {
            instruction: `🗝️ CERROJO DE LA GRUTA: Cancela la potencia y la raíz de igual índice para liberar el cofre.`,
            display: `<sup>${power}</sup>√(${base}<sup>${power}</sup>) = ?`,
            correct: ansStr,
            options: shuffleArray(Array.from(options))
        };
    } else {
        const square = base * base;
        const ansStr = `${base}`;
        let options = new Set([ansStr, `${square * 2}`, `${Math.floor(base / 2)}`, `${square}`]);
        return {
            instruction: `🗝️ RAÍZ DEL CAPITÁN: Determina la raíz cuadrada exacta.`,
            display: `√(${square}) = ?`,
            correct: ansStr,
            options: shuffleArray(Array.from(options))
        };
    }
}

// 4. EVALUACIÓN DE RESPUESTAS
function checkAnswer(selected) {
    document.querySelectorAll('#options-container button').forEach(b => b.disabled = true);
    processResult(selected.toString().trim() === correctAnswer.toString().trim());
}

function checkDirectAnswer() {
    const input = document.getElementById('direct-answer');
    const userVal = input.value.trim();
    if (!userVal) return;
    input.disabled = true;
    document.getElementById('btn-submit-answer').disabled = true;
    processResult(userVal.toLowerCase() === correctAnswer.toLowerCase());
}


*/
function processResult(isCorrect) {
    if(answered || ended) return; answered=true;
    document.querySelectorAll('#screen-game #options-container button, #structured-container input, #structured-container button, #drag-game-container button, #cable-game-container button').forEach(e=>e.disabled=true);
    const feedback = document.getElementById('feedback');
    serverStats[currentActiveServer].total++;
    if (isCorrect) serverStats[currentActiveServer].correct++;

    if (gameMode === 'solitario') {
        soloTotal++;
        if (isCorrect) {
            playSFX('correct'); soloCorrect++;
            feedback.style.color = '#2ecc71';
            feedback.innerText = `⚓ ¡RUMBO CORRECTO, CAPITÁN ${playerName.toUpperCase()}! (+1 Millas Navales)`;
        } else {
            playSFX('wrong');
            feedback.style.color = '#e74c3c';
            feedback.innerText = `🌊 ¡GALEÓN ENCALLADO! Las coordenadas correctas eran:`;
        }
    } else {
        const teamName = currentTurn === 1 ? team1Name : team2Name;
        if (isCorrect) {
            playSFX('correct'); feedback.style.color = '#2ecc71';
            feedback.innerText = `💥 ¡RÁFAGA DE CAÑÓN EXITOSA DE ${teamName}! (+1 Punto)`;
            if (currentTurn === 1) scoreTeam1++; else scoreTeam2++;
        } else {
            playSFX('wrong'); feedback.style.color = '#e74c3c';
            feedback.innerText = `💨 DISPARO FALLIDO DE ${teamName}. La respuesta era:`;
        }
        currentTurn = currentTurn === 1 ? 2 : 1;
        currentRound++;
    }
    if(!isCorrect){const solution=document.createElement('div');solution.className='nav-solution';renderMath(solution,correctAnswer);feedback.append(solution);}
    document.getElementById('btn-next').classList.remove('hidden');
    updateUI();
}

function updateUI() {
    const container = document.getElementById('scoreboard-container');
    const abortBtn = document.getElementById('btn-abort-game');
    const label = currentActiveServer.toUpperCase();

    if (gameMode === 'solitario') {
        abortBtn.innerText = "🏁 Regresar al Puerto";
        container.innerHTML = `
            <div class="team-score active-team">🏴‍☠️ CAPITÁN: ${playerName}</div>
            <div id="round-info">ISLA: ${label}</div>
            <div class="team-score">💰 ACIERTOS: ${soloCorrect} de ${soloTotal} (♾️ Libre)</div>
        `;
    } else {
        abortBtn.innerText = "🏁 Abortar Batalla";
        container.innerHTML = `
            <div class="team-score ${currentTurn === 1 ? 'active-team' : ''}">${team1Name}: ${scoreTeam1} pts</div>
            <div id="round-info">DISPARO: ${currentRound} / ${maxRounds} (${label})</div>
            <div class="team-score ${currentTurn === 2 ? 'active-team' : ''}">${team2Name}: ${scoreTeam2} pts</div>
        `;
    }
}

function confirmEndGame() {
    const msg = gameMode === 'solitario' 
        ? "¿Deseas atracar en el puerto y cerrar tu bitácora de navegación?" 
        : "¿Estás seguro de que deseas abortar la batalla naval?";
    if (confirm(msg)) endGame();
}

// 5. REPORTE FINAL DE BITÁCORA
async function endGame() {
    if(ended)return; ended=true;
    const resultsTitle = document.getElementById('results-title');
    const winnerMessage = document.getElementById('winner-message');
    const finalScores = document.getElementById('final-scores');

    if (gameMode === 'solitario') {
        resultsTitle.innerText = "📜 BITÁCORA OFICIAL DE EXPEDICIÓN 📜";
        winnerMessage.innerText = `¡Expedición Concluida, Capitán ${playerName}!`;
        const accuracy = soloTotal > 0 ? Math.round((soloCorrect / soloTotal) * 100) : 0;

        let reportHTML = `
            <div style="background: rgba(212, 175, 55, 0.05); padding: 18px; border-radius: 8px; border: 1px dashed #d4af37; text-align: left; max-width: 480px; margin: 0 auto;">
                <p><strong>Navegante / Capitán:</strong> ${playerName}</p>
                <p><strong>Isla Explorada:</strong> ${selectedServer === 'root' ? 'EL CALAMAR REAL (Prueba del Capitán)' : selectedServer.toUpperCase()}</p>
                <p><strong>Versión:</strong> 2.0</p>
                <hr style="border: 0; border-top: 1px dashed #d4af37; margin: 10px 0;">
                <p><strong>Coordenadas Calculadas:</strong> ${soloTotal}</p>
                <p><strong>Aciertos Logrados:</strong> ${soloCorrect}</p>
                <p><strong>Efectividad Naviera:</strong> <span style="color:#2ecc71; font-weight:bold;">${accuracy}%</span></p>
        `;

        if (selectedServer === 'root') {
            reportHTML += `<hr style="border: 0; border-top: 1px dashed #d4af37; margin: 10px 0;">
                <p style="font-weight: bold; color: #f39c12; text-align: center;">📊 Desglose por Islas del Archipiélago:</p>`;
            for (let k in serverStats) {
                const s = serverStats[k];
                const acc = s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0;
                reportHTML += `<p>• <strong>${s.name}:</strong> ${s.correct}/${s.total} (${acc}%)</p>`;
            }
        }

        reportHTML += `</div><p style="font-size: 0.95rem; color: #d1d5db; margin-top: 15px;">📷 <em>Captura esta pantalla para evidenciar tu travesía.</em></p>`;
        finalScores.innerHTML = reportHTML;

        if (soloTotal > 0) {
            try {
                await saveScore({
                    gameId: 'navegantes',
                    gameTitle: 'Navegantes del Abismo',
                    studentName: playerName,
                    mode: `${selectedServer}_${difficultyLevel}_${questionType}`,
                    score: soloCorrect,
                    effectiveness: accuracy,
                    details: `Isla: ${selectedServer.toUpperCase()} | Versión: 2.0 | Catalejo: ${questionType}`
                });
            } catch (err) { console.error("Error al guardar en Firestore:", err); }
        }
    } else {
        // Ceremonia competitiva: presentación solamente, sin modificar el puntaje.
        const shots = Math.max(0, currentRound - 1);
        const attempts1 = Math.ceil(shots / 2);
        const attempts2 = Math.floor(shots / 2);
        const tie = scoreTeam1 === scoreTeam2;
        const winningTeam = scoreTeam1 > scoreTeam2 ? team1Name : team2Name;
        const escapeHTML = (value) => String(value).replace(/[&<>"']/g, char =>
            ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
        const teamCard = (name, score, attempts, victorious, side) => `
            <article class="naval-result-ship ${victorious ? 'naval-champion' : ''}">
                <div class="naval-ship-icon" aria-hidden="true">${side === 1 ? '⛵' : '🚢'}</div>
                <div class="naval-ship-role">${victorious ? '🏆 GALEÓN VICTORIOSO' : tie ? '⚓ HONOR COMPARTIDO' : '⚓ GALEÓN CONTENDIENTE'}</div>
                <h3>${escapeHTML(name)}</h3>
                <div class="naval-ship-score">${score}<span> puntos</span></div>
                <div class="naval-ship-stats"><span>🎯 Aciertos: <b>${score}</b></span><span>💥 Disparos: <b>${attempts}</b></span><span>🧭 Precisión: <b>${attempts ? Math.round(score / attempts * 100) : 0}%</b></span></div>
            </article>`;
        resultsTitle.innerText = "⚓ EL VEREDICTO DE LOS SIETE MARES ⚓";
        winnerMessage.innerText = tie
            ? "🤝 ¡Dos galeones, un mismo honor!"
            : `🏆 ¡Victoria para ${winningTeam}!`;
        finalScores.innerHTML = `
            <div class="naval-ceremony">
                <p class="naval-ceremony-intro">${tie
                    ? 'Los cañones callan y el océano reconoce a dos tripulaciones de igual valor.'
                    : 'Los cañones guardan silencio. ¡El mar proclama al galeón vencedor!'}</p>
                <div class="naval-result-fleet">
                    ${teamCard(team1Name, scoreTeam1, attempts1, !tie && scoreTeam1 > scoreTeam2, 1)}
                    <div class="naval-versus" aria-label="contra">⚔️<span>VS</span></div>
                    ${teamCard(team2Name, scoreTeam2, attempts2, !tie && scoreTeam2 > scoreTeam1, 2)}
                </div>
                <div class="naval-battle-summary">
                    <span>📜 Disparos realizados: <strong>${shots} de ${maxRounds}</strong></span>
                    <span>🎯 Aciertos totales: <strong>${scoreTeam1 + scoreTeam2}</strong></span>
                    <span>🌊 Resultado: <strong>${tie ? 'Empate honorable' : 'Victoria por ' + Math.abs(scoreTeam1 - scoreTeam2) + (Math.abs(scoreTeam1 - scoreTeam2) === 1 ? ' punto' : ' puntos')}</strong></span>
                </div>
                <p class="naval-ceremony-footer">«QUE RUJAN LOS MARES, EL CONOCIMIENTO GUIARÁ NUESTRO DESTINO»</p>
            </div>`;
    }
    showScreen('screen-results');
    playSFX('victory');
}

function resetToServerSelection() { showScreen('screen-server'); }

// 6. LEADERBOARD / BITÁCORA NAVAL CON FIRESTORE
let currentLeaderboardServer = 'isla1'; 
let currentLeaderboardLevel = '1';
let currentLeaderboardType = 'multiple';

async function switchLeaderboardMode(server) {
    currentLeaderboardServer = String(server).toLowerCase();
    ['isla1', 'isla2', 'isla3', 'root'].forEach(s => {
        const btn = document.getElementById(`btn-tab-${s}`);
        if (btn) btn.classList.toggle('active', currentLeaderboardServer === s);
    });
    await loadLeaderboard();
}

async function onLeaderboardLevelChange() {
    currentLeaderboardLevel = document.getElementById('leaderboard-level-select').value;
    await loadLeaderboard();
}

async function onLeaderboardTypeChange() {
    currentLeaderboardType = document.getElementById('leaderboard-type-select').value;
    await loadLeaderboard();
}

async function openLeaderboardModal() {
    document.getElementById('modal-leaderboard').classList.remove('hidden');
    await loadLeaderboard();
}

function closeLeaderboardModal() { document.getElementById('modal-leaderboard').classList.add('hidden'); }

async function loadLeaderboard() {
    const tbody = document.getElementById('leaderboard-body');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="4">Consultando la bitácora del mar...</td></tr>';
    const combinedMode = `${currentLeaderboardServer}_${currentLeaderboardLevel}_${currentLeaderboardType}`;

    try {
        const scores = await getTopScores('navegantes', combinedMode, 10);
        if (!scores || scores.length === 0) {
            tbody.innerHTML = `<tr><td colspan="4">Sin récords registrados en ${currentLeaderboardServer.toUpperCase()}. ¡Sé el primer Capitán!</td></tr>`;
            return;
        }
        tbody.innerHTML = '';
        scores.forEach((item, index) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : index + 1}</td>
                <td><strong>${item.studentName}</strong></td>
                <td>${item.score}</td>
                <td>${item.effectiveness}%</td>
            `;
            tbody.appendChild(tr);
        });
    } catch (e) {
        tbody.innerHTML = '<tr><td colspan="4">No se pudo obtener la bitácora naval.</td></tr>';
    }
}

// 7. EXPOSICIÓN GLOBAL
window.showScreen = showScreen;
window.previousStoryPage = previousStoryPage;
window.nextStoryPage = nextStoryPage;
window.skipStory = skipStory;
window.selectServer = selectServer;
window.selectDifficulty = selectDifficulty;
window.selectGameMode = selectGameMode;
window.startSoloGame = startSoloGame;
window.startGame = startGame;
// window.checkAnswer = checkAnswer;
// window.checkDirectAnswer = checkDirectAnswer;
window.loadNextQuestion = loadNextQuestion;
window.confirmEndGame = confirmEndGame;
window.resetToServerSelection = resetToServerSelection;
window.toggleAudio = toggleAudio;
window.openAudioSettings = openAudioSettings;
window.closeAudioSettings = closeAudioSettings;
window.updateVolumes = updateVolumes;
window.switchLeaderboardMode = switchLeaderboardMode;
window.onLeaderboardLevelChange = onLeaderboardLevelChange;
window.onLeaderboardTypeChange = onLeaderboardTypeChange;
window.openLeaderboardModal = openLeaderboardModal;
window.closeLeaderboardModal = closeLeaderboardModal;
// Exposición global
// window.checkSequenceAnswer = checkSequenceAnswer;
// window.moveSequence = moveSequence;