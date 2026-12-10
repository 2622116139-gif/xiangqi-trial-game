const pieceRules = [
  { type: 'king', red: '帅', black: '将', rule: '在九宫内横走或直走一格。将帅不能在同一路上中间无子相隔。' },
  { type: 'guard', red: '仕', black: '士', rule: '在九宫内斜走一格。' },
  { type: 'elephant', red: '相', black: '象', rule: '斜走两格（田字），不能过河；田字中心有棋子就不能走。' },
  { type: 'horse', red: '马', black: '马', rule: '走日字：先横或竖一格，再沿同方向斜走一格。第一格有子就会蹩马腿。' },
  { type: 'rook', red: '车', black: '车', rule: '横着或竖着走，格数不限，但不能越过其他棋子。' },
  { type: 'cannon', red: '炮', black: '炮', rule: '不吃子时像车一样走；吃子时与目标之间必须恰好隔一枚棋子。' },
  { type: 'pawn', red: '兵', black: '卒', rule: '过河前只能向前一格；过河后也能横走一格，始终不能后退。' }
];

const rulesByType = Object.fromEntries(pieceRules.map(rule => [rule.type, rule]));

function piece(type, side, x, y) {
  return { type, side, x, y, name: rulesByType[type][side] };
}

function opening() {
  const backRank = ['rook', 'horse', 'elephant', 'guard', 'king', 'guard', 'elephant', 'horse', 'rook'];
  return ['black', 'red'].flatMap(side => {
    const bottom = side === 'red';
    return [
      ...backRank.map((type, x) => piece(type, side, x, bottom ? 9 : 0)),
      ...[1, 7].map(x => piece('cannon', side, x, bottom ? 7 : 2)),
      ...[0, 2, 4, 6, 8].map(x => piece('pawn', side, x, bottom ? 6 : 3))
    ];
  });
}

function samePoint(a, b) {
  return a.x === b.x && a.y === b.y;
}

const setupPieces = [
  piece('rook', 'red', 0, 9),
  piece('cannon', 'red', 7, 7),
  piece('pawn', 'red', 4, 6),
  piece('king', 'black', 4, 0)
];

const blackKing = piece('king', 'black', 4, 0);
const redKing = piece('king', 'red', 4, 9);

function quiz(prompt, options, answer, hint, success, pieces = opening()) {
  return { mode: 'quiz', prompt, options, answer, hint, success, pieces };
}

function identify(prompt, answer, hint, success) {
  return { mode: 'identify', prompt, answer, hint, success, pieces: opening() };
}

function place(index, prompt, hint, success) {
  const trayPiece = setupPieces[index];
  const missing = setupPieces.slice(index);
  return {
    mode: 'place', prompt, hint, success, trayPiece,
    pieces: opening().filter(p => !missing.some(m => samePoint(p, m)))
  };
}

function exercise(mode, prompt, source, others, hint, success, target) {
  return { mode, prompt, source, pieces: [source, ...others], hint, success, target };
}

const courses = [
  {
    title: '棋盘初探', subtitle: '河界、九宫与交叉点',
    lessonTitle: '先看懂这张棋盘',
    lesson: '棋盘有 9 条竖线、10 条横线。上下各有一个画着「×」的九宫，中间的河界把棋盘分成两方。',
    note: '落子时把棋子放在两条线的交叉点上，不是放进格子里。',
    steps: [
      quiz('棋盘中间的分界叫什么？', ['九宫', '楚河汉界', '中路', '底线'], 1,
        '看棋盘正中央，河的两边各写了两个字。', '答对了！楚河汉界把棋盘分成红方和黑方的阵地。'),
      { mode: 'zone', prompt: '在棋盘上，点出红方九宫内的任一个交叉点。',
        pieces: opening(), hint: '红方在下面。找到靠近红帅、画着「×」的三乘三区域。',
        success: '找对了！两方各有一个九宫，帅（将）和仕（士）都不能走出自己的九宫。' },
      quiz('象棋应该把棋子放在哪里？', ['格子的正中央', '两条线的交叉点', '河界文字上', '棋盘外框上'], 1,
        '看看开局时，棋子压住的是格子还是线与线相交的点？', '没错！整张棋盘共有 9 × 10 = 90 个交叉点。')
    ]
  },
  {
    title: '棋子点名', subtitle: '认识红黑七类棋子',
    lessonTitle: '两军棋子，一一对应',
    lesson: '每方 16 枚棋子：1 帅（将），2 仕（士）、2 相（象）、2 马、2 车、2 炮、5 兵（卒）。',
    note: '车在象棋里常读作 jū。棋盘上用「车、马、炮」的简体写法，传统棋具也可能写作「車、馬、砲」。',
    steps: [
      identify('请在棋盘上点出红方主帅。', { type: 'king', side: 'red' },
        '红方主帅叫「帅」，在红方底线的正中央。', '红方叫帅，黑方叫将。对局的目标是将死或困毙对方。'),
      identify('请找出一枚黑方的象。', { type: 'elephant', side: 'black' },
        '黑方写「象」，红方写「相」。黑棋在棋盘上半部。', '找到了！红相和黑象虽然字不一样，走法完全相同。'),
      identify('请找出一枚红方的炮。', { type: 'cannon', side: 'red' },
        '炮单独占一条横线，在红方底线数上来的第三条横线上。', '找到了！每方开局有两门炮。'),
      quiz('红方的「兵」，在黑方叫作什么？', ['士', '将', '卒', '象'], 2,
        '黑方前沿有五枚同名棋子，看一看它们写的字。', '没错！红方是兵，黑方是卒。')
    ]
  },
  {
    title: '纵横有路', subtitle: '认识中路、边路和河沿',
    lessonTitle: '从自己右手边开始数',
    lesson: '纵线称作「路」。双方都从自己右手边数起：红方用一至九，黑方用 1 至 9。因此红方二路和黑方 8 路在同一条线上。',
    note: '五路叫中路，一、九路是边路，四、六路常叫肋道。最靠近己方的横线是底线，紧邻河界的横线叫河沿。',
    steps: [
      { mode: 'file', prompt: '请点击棋盘下方标号中的「红方二路」。', pieces: opening(), answer: 7,
        hint: '红方站在棋盘下方，从屏幕右边向左数第二条纵线。',
        success: '正是红方二路！从黑方视角看，同一条线叫 8 路。' },
      quiz('穿过帅和将开局位置的纵线叫什么？', ['边路', '五路（中路）', '底线', '河沿'], 1,
        '两枚主帅都在各自那一边的正中央。', '答对了！两方的五路都在棋盘中间，所以也叫中路。'),
      quiz('紧挨着河界的两条横线叫什么？', ['肋道', '边路', '底线', '河沿'], 3,
        '想一想，紧挨着河的地方，像不像河的两岸？', '答对了！河界上下各有一条河沿。')
    ]
  },
  {
    title: '排兵布阵', subtitle: '动手补全开局阵型',
    lessonTitle: '底线、炮位、兵线',
    lesson: '从一侧底角数起，底线依次是车、马、相（象）、仕（士）、帅（将）、仕（士）、相（象）、马、车。',
    note: '从己方底线算起，炮在第 3 条横线的二、八路；兵（卒）在第 4 条横线的一、三、五、七、九路。',
    steps: [
      place(0, '把缺少的红车放回开局位置。', '车在底线的两个角。这里空着的是红方左下角。', '红车归位！两辆车分守底线两角。'),
      place(1, '把缺少的红炮放回开局位置。', '从红方底线向上数第三条横线，找已经摆好的红炮的对称位置。', '炮归位了！两门炮分列己方二、八路。'),
      place(2, '把缺少的红兵补到自己的位置。', '五个兵站在同一条横线上，每隔一路站一个。', '兵归位了！五个兵在一、三、五、七、九路。'),
      place(3, '最后，把黑将放回它的开局位置。', '黑方底线在最上面，黑将站在五路。', '黑将归位，32 枚棋子全部摆好！')
    ]
  },
  {
    title: '妙手走棋', subtitle: '七类棋子逐个练',
    lessonTitle: '先选棋子，再选落点',
    lesson: '先点击题目里的红棋，再点想走到的交叉点。这个关卡只练不吃子的走法。',
    note: '遇到拦路、蹩腿、塞象眼等情况，可以打开「看提示」，再选一次棋子。',
    steps: [
      exercise('move', '让红车沿横线或纵线走到一个空点。', piece('rook', 'red', 4, 7),
        [piece('pawn', 'red', 4, 5), piece('pawn', 'red', 2, 7)],
        '车沿横线或纵线走，不能越过兵，也不必只走一格。', '红车走成了！车可以走多格，但路上不能有阻挡。'),
      exercise('move', '让红马走出一个日字。', piece('horse', 'red', 4, 7),
        [piece('pawn', 'red', 4, 6)],
        '红马正上方的一格被挡住了。试试先向左、向右或向下跨出第一格。', '红马走成了！向上的马腿被挡，只能选其他方向。'),
      exercise('move', '让红相走一个田字，并留在河的这一侧。', piece('elephant', 'red', 4, 7),
        [piece('pawn', 'red', 3, 6)],
        '相斜走两格。左上方的田字中心有兵，可以试试其他方向。', '红相走成了！田字中心不能有棋子，红相也不能过河。'),
      exercise('move', '让红仕在九宫里斜走一格。', piece('guard', 'red', 3, 9),
        [redKing, blackKing, piece('pawn', 'red', 4, 6)],
        '从九宫左下角，沿斜线走到九宫中央。', '红仕走成了！只斜走一格，不能离开九宫。'),
      exercise('move', '让红帅在九宫里横走或直走一格。', redKing,
        [blackKing, piece('pawn', 'red', 4, 6)],
        '红帅不能斜走；这里红兵隔开了同一路上的两位主帅。', '红帅走成了！帅和将都只能在九宫里横走或直走一格。'),
      exercise('move', '让红炮走到一个空着的交叉点。', piece('cannon', 'red', 1, 7),
        [piece('pawn', 'red', 1, 5)],
        '不吃子的时候，炮和车一样，既不能斜走，也不能跳过棋子。', '红炮走成了！不吃子时，不需要炮架。'),
      exercise('move', '让还没过河的红兵向前一步。', piece('pawn', 'red', 4, 6), [],
        '红方在下边，所以红兵的前方就是棋盘上方。过河前还不能横走。', '红兵向前走了一格！过河后才能横走，仍然不能后退。')
    ]
  },
  {
    title: '吃子挑战', subtitle: '试试直吃和隔子吃',
    lessonTitle: '吃子，就是占据对方的点',
    lesson: '多数棋子用自己的走法吃对方棋子：移动到对方的交叉点，再把对方棋子移出棋盘。不能吃己方棋子。',
    note: '炮是例外：不吃时不能越子，吃子时反而必须越过恰好一个炮架，炮架可红可黑。',
    steps: [
      exercise('capture', '用红车吃掉同一横线上的黑卒。', piece('rook', 'red', 2, 5),
        [piece('pawn', 'red', 2, 4), piece('pawn', 'black', 2, 2), piece('pawn', 'black', 6, 5)],
        '红车上方有红兵挡路；看看它的右边，路是通的。', '吃到了！红车占据了黑卒原来的位置。', { x: 6, y: 5 }),
      exercise('capture', '找准炮架，用红炮吃掉黑卒。', piece('cannon', 'red', 4, 7),
        [piece('pawn', 'red', 4, 5), piece('pawn', 'black', 4, 2), piece('pawn', 'black', 7, 7)],
        '两个黑卒都与红炮在一直线上，但只有上面的黑卒与炮之间隔着一枚棋子。',
        '吃到了！红兵是炮架；右边的黑卒虽然同线，但没有炮架，不能吃。', { x: 4, y: 2 }),
      exercise('capture', '红兵已经过河，试着横走吃卒。', piece('pawn', 'red', 4, 4),
        [piece('pawn', 'black', 5, 4), piece('pawn', 'black', 4, 5)],
        '过河后的兵可以横走一格，但背后的黑卒无论如何都吃不到。',
        '吃到了！过河后可横走，也可向前走，但不能后退。', { x: 5, y: 4 })
    ]
  },
  {
    title: '棋里有故事', subtitle: '典故与通关考验',
    lessonTitle: '楚河汉界与《橘中秘》',
    lesson: '「楚河汉界」让人想起秦末项羽、刘邦以鸿沟为界的故事。棋盘借这个名字表现两军对阵，这并不等于象棋诞生于那个年代。',
    note: '明代象棋谱《橘中秘》的书名，借用了橘子里藏有下棋仙人的传说。传说与棋史不是一回事。',
    steps: [
      quiz('「楚河汉界」让人想起哪两个人的故事？', ['曹操与刘备', '项羽与刘邦', '孙膑与庞涓', '韩信与张良'], 1,
        '一个是西楚霸王，另一个后来建立了汉朝。', '答对了！楚、汉分别让人想到项羽和刘邦。'),
      quiz('《橘中秘》的书名，借用了什么传说？', ['橘子里有仙人下棋', '兵卒用橘子过河', '古人用橘皮做棋盘', '将帅在橘林会面'], 0,
        '想象切开一只橘子，里面却藏着一盘棋。', '答对了！这是一个传说；《橘中秘》则是真实流传的明代象棋谱。'),
      quiz('同一路的将和帅之间没有别的棋子，这样的局面允许吗？',
        ['允许，只要没过河', '不允许，将帅不能照面', '允许，只要轮到红方', '允许，只要不在九宫中间'], 1,
        '礼让可不够：要想让它们留在同一路，中间还得有棋子隔开。',
        '答对了！中间无子的将帅不能照面。你完成了最后一关！',
        [blackKing, redKing])
    ]
  }
];
