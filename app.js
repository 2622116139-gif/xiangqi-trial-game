const byId = id => document.getElementById(id);
const ui = Object.fromEntries([
  'board', 'blackFiles', 'redFiles', 'levelList', 'progressTrack', 'progressText', 'levelTag',
  'levelTitle', 'boardMode', 'boardNote', 'boardPrompt', 'taskCount', 'taskText', 'taskOptions', 'hintBtn',
  'hintText', 'feedback', 'nextBtn', 'previousBtn', 'lessonTitle', 'lessonText', 'lessonNote',
  'referenceBtn', 'referenceList', 'referenceDialog', 'resetBtn', 'resetDialog',
  'confirmReset', 'finishReset', 'completionDialog'
].map(id => [id, byId(id)]));

const redFiles = ['九', '八', '七', '六', '五', '四', '三', '二', '一'];
const points = Array.from({ length: 90 }, (_, index) => ({ x: index % 9, y: Math.floor(index / 9) }));
const rankNames = { red: '红', black: '黑' };
const storageKey = 'small-chess-academy-v1';
const mobileLayout = window.matchMedia('(max-width: 620px)');
const getAt = (pieces, point) => pieces.find(p => samePoint(p, point));
const inPalace = (point, side) => point.x >= 3 && point.x <= 5 && (side === 'red' ? point.y >= 7 : point.y <= 2);
const hasCrossed = (point, side) => side === 'red' ? point.y <= 4 : point.y >= 5;
const keyAt = point => `${point.x},${point.y}`;

let { records, levelIndex, stepIndex } = loadProgress();
let selected = false;
let hintOpen = false;
let inspected = null;
let wrong = null;
let boardFocus = null;

function loadProgress() {
  const empty = { records: courses.map(() => []), levelIndex: 0, stepIndex: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved || !Array.isArray(saved.records) || saved.records.length !== courses.length) return empty;
    const records = empty.records.map((answers, index) =>
      Array.isArray(saved.records[index]) ? saved.records[index].slice(0, courses[index].steps.length) : answers);
    const unlocked = records.findIndex((answers, index) => answers.length < courses[index].steps.length);
    const last = unlocked === -1 ? courses.length - 1 : unlocked;
    const levelIndex = Number.isInteger(saved.levelIndex) ? Math.max(0, Math.min(saved.levelIndex, last)) : 0;
    const stepLimit = Math.min(records[levelIndex].length, courses[levelIndex].steps.length - 1);
    const stepIndex = Number.isInteger(saved.stepIndex) ? Math.max(0, Math.min(saved.stepIndex, stepLimit)) : 0;
    return { records, levelIndex, stepIndex };
  } catch {
    return empty;
  }
}

function saveProgress() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ records, levelIndex, stepIndex }));
  } catch {
    // The game remains playable if browser storage is unavailable.
  }
}

function isComplete(index) {
  return records[index].length === courses[index].steps.length;
}

function activeStep() {
  return courses[levelIndex].steps[stepIndex];
}

function activeAnswer() {
  return records[levelIndex][stepIndex];
}

function element(tag, className, label) {
  const node = document.createElement(tag);
  node.className = className;
  if (label !== undefined) node.textContent = label;
  if (tag === 'button') node.type = 'button';
  return node;
}

function renderMap() {
  const completedCount = courses.filter((_, index) => isComplete(index)).length;
  ui.progressText.textContent = `${completedCount} / ${courses.length} 关`;
  ui.progressTrack.setAttribute('aria-valuemax', courses.length);
  ui.progressTrack.setAttribute('aria-valuenow', completedCount);
  ui.progressTrack.replaceChildren(...courses.map((_, index) =>
    element('span', index < completedCount ? 'progress-segment filled' : 'progress-segment')));

  ui.levelList.replaceChildren(...courses.map((course, index) => {
    const li = element('li', 'level-entry');
    const button = element('button', 'level-button');
    const done = isComplete(index);
    button.disabled = index > 0 && !isComplete(index - 1);
    if (index === levelIndex) button.setAttribute('aria-current', 'step');
    const marker = element('span', 'level-marker', done ? '✓' : String(index + 1).padStart(2, '0'));
    marker.setAttribute('aria-hidden', 'true');
    const titles = element('span', 'level-titles');
    titles.append(element('strong', '', course.title), element('small', '', course.subtitle));
    button.append(marker, titles);
    if (button.disabled) {
      const lock = element('i', 'icon lock-icon');
      lock.setAttribute('aria-hidden', 'true');
      button.append(lock);
    }
    button.setAttribute('aria-label', `第 ${index + 1} 关，${course.title}${done ? '，已通关' : button.disabled ? '，未解锁' : ''}`);
    button.addEventListener('click', () => {
      if (levelIndex === index) return;
      levelIndex = index;
      stepIndex = isComplete(index) ? 0 : records[index].length;
      renderStep(true);
    });
    li.append(button);
    return li;
  }));
}

function renderStep(focusHeading = false) {
  selected = false;
  hintOpen = false;
  inspected = null;
  wrong = null;
  boardFocus = null;

  const course = courses[levelIndex];
  const step = activeStep();
  ui.levelTag.textContent = `第 ${levelIndex + 1} 关`;
  ui.levelTitle.textContent = course.title;
  ui.lessonTitle.textContent = course.lessonTitle;
  ui.lessonText.textContent = course.lesson;
  ui.lessonNote.textContent = course.note;
  ui.taskCount.textContent = `${stepIndex + 1} / ${course.steps.length}`;
  ui.taskText.textContent = step.prompt;
  placePrompt();
  ui.hintText.textContent = step.hint;
  ui.taskOptions.replaceChildren();

  if (step.mode === 'quiz') {
    step.options.forEach((option, index) => {
      const button = element('button', 'option-button');
      const letter = element('span', 'option-letter', String.fromCharCode(65 + index));
      letter.setAttribute('aria-hidden', 'true');
      button.append(letter, element('span', 'option-label', option));
      button.addEventListener('click', () => {
        if (index === step.answer) answer({ option: index });
        else markWrong({ option: index }, '再想一想，可以查看提示后重试。');
      });
      ui.taskOptions.append(button);
    });
  } else if (step.mode === 'place') {
    const button = element('button', 'tray-button');
    const token = element('span', `piece-disc ${step.trayPiece.side}`, step.trayPiece.name);
    token.setAttribute('aria-hidden', 'true');
    button.append(token, element('span', '', `待摆：${rankNames[step.trayPiece.side]}${step.trayPiece.name}`));
    button.addEventListener('click', () => {
      selected = !selected;
      wrong = null;
      setFeedback();
      renderControls();
      renderBoard();
      if (selected && keyboardActivation) ui.board.querySelector('[tabindex="0"]')?.focus();
      else if (selected && mobileLayout.matches) ui.taskText.scrollIntoView({ block: 'start' });
    });
    ui.taskOptions.append(button);
  } else {
    const instructions = {
      zone: '点击棋盘上的交叉点作答。',
      identify: '直接点击棋盘上的棋子。',
      file: '点击棋盘下方的一至九路标号。',
      move: '先点指定棋子，再点空着的交叉点。',
      capture: '先点指定棋子，再点想吃的对方棋子。'
    };
    ui.taskOptions.append(element('p', 'interaction-guide', instructions[step.mode]));
  }

  renderMap();
  renderControls();
  renderBoard();
  setFeedback(activeAnswer() ? step.success : '', 'success');
  saveProgress();
  if (focusHeading) ui.taskText.focus();
}

function renderControls() {
  const step = activeStep();
  const result = activeAnswer();
  [...ui.taskOptions.querySelectorAll('.option-button')].forEach((button, index) => {
    button.classList.toggle('correct', result?.option === index);
    button.classList.toggle('wrong', wrong?.option === index);
    button.disabled = Boolean(result);
  });
  const tray = ui.taskOptions.querySelector('.tray-button');
  if (tray) {
    tray.setAttribute('aria-pressed', String(selected));
    tray.disabled = Boolean(result);
    tray.lastElementChild.textContent = result ? '已归位' : selected ? '已选中，点击棋盘交叉点' : `待摆：${rankNames[step.trayPiece.side]}${step.trayPiece.name}`;
  }
  ui.hintBtn.hidden = Boolean(result);
  ui.hintBtn.setAttribute('aria-expanded', String(hintOpen && !result));
  ui.hintBtn.lastChild.textContent = hintOpen ? '收起提示' : '看提示';
  ui.hintText.hidden = !hintOpen || Boolean(result);
  ui.nextBtn.disabled = !result;
  const lastStep = stepIndex === courses[levelIndex].steps.length - 1;
  ui.nextBtn.firstChild.textContent = lastStep ? levelIndex === courses.length - 1 ? '查看通关结果 ' : '进入下一关 ' : '下一题 ';
  ui.previousBtn.hidden = stepIndex === 0;
}

function positionPoint(node, point) {
  node.style.left = `${point.x * 12.5}%`;
  node.style.top = `${point.y * 100 / 9}%`;
  return node;
}

function addLine(fragment, className, point) {
  fragment.append(positionPoint(element('span', `board-line ${className}`), point));
}

function renderGrid(fragment) {
  for (let x = 0; x < 9; x++) {
    if (x === 0 || x === 8) addLine(fragment, 'line-vertical full', { x, y: 0 });
    else {
      addLine(fragment, 'line-vertical', { x, y: 0 });
      addLine(fragment, 'line-vertical', { x, y: 5 });
    }
  }
  for (let y = 0; y < 10; y++) addLine(fragment, 'line-horizontal', { x: 0, y });
  for (const y of [0, 7]) {
    addLine(fragment, 'palace-line descending', { x: 3, y });
    addLine(fragment, 'palace-line ascending', { x: 5, y });
  }
  const river = element('div', 'river');
  river.append(element('span', '', '楚 河'), element('span', '', '汉 界'));
  fragment.append(river);
  for (const { x, y } of points) {
    const cannonPoint = (y === 2 || y === 7) && (x === 1 || x === 7);
    const pawnPoint = (y === 3 || y === 6) && x % 2 === 0;
    if (!cannonPoint && !pawnPoint) continue;
    const stencil = positionPoint(element('span', 'position-stencil'), { x, y });
    if (x > 0) stencil.append(element('i', 'stencil-left'));
    if (x < 8) stencil.append(element('i', 'stencil-right'));
    fragment.append(stencil);
  }
}

function renderFiles(step, result) {
  for (const side of ['black', 'red']) {
    const container = ui[`${side}Files`];
    const active = step.mode === 'file' && side === 'red';
    const refocus = container.contains(document.activeElement) ? document.activeElement.dataset.file : undefined;
    const labels = redFiles.map((numeral, x) => {
      const label = element(active ? 'button' : 'span', 'file-label', side === 'red' ? numeral : x + 1);
      if (active) {
        label.dataset.file = x;
        label.disabled = Boolean(result);
        label.setAttribute('aria-label', `红方${numeral}路`);
        label.classList.toggle('correct', result?.x === x);
        label.classList.toggle('wrong', wrong?.file === x);
        label.addEventListener('click', () => {
          if (x === step.answer) answer({ x });
          else markWrong({ file: x }, '这不是红方二路。红方要从下方的右手边数。');
        });
      }
      return label;
    });
    container.replaceChildren(...labels);
    if (refocus !== undefined && !result) labels[Number(refocus)].focus({ preventScroll: true });
  }
}

function renderBoard() {
  const step = activeStep();
  const result = activeAnswer();
  const activePoint = ui.board.contains(document.activeElement);
  const fragment = document.createDocumentFragment();
  const decoration = element('div', 'board-decoration');
  decoration.setAttribute('aria-hidden', 'true');
  renderGrid(decoration);
  if (step.mode === 'file' && result) addLine(decoration, 'file-highlight', { x: result.x, y: 0 });
  if (step.mode === 'zone' && (hintOpen || result)) {
    decoration.append(positionPoint(element('span', 'palace-highlight'), { x: 3, y: 7 }));
  }
  fragment.append(decoration);

  let pieces = step.pieces;
  const moving = step.mode === 'move' || step.mode === 'capture';
  if (result && moving) {
    pieces = [...pieces.filter(p => !samePoint(p, step.source) && !samePoint(p, result)), { ...step.source, ...result }];
  }
  if (result && step.mode === 'place') pieces = [...pieces, step.trayPiece];

  const allPoints = !result && (moving || step.mode === 'zone' || (step.mode === 'place' && selected));
  const defaultPoint = boardFocus || step.source || (step.mode === 'place' && selected ? { x: 4, y: 5 } : getAt(pieces, { x: 4, y: 9 })) || pieces[0];
  for (const point of points) {
    const occupant = getAt(pieces, point);
    const isInteractive = Boolean(occupant || allPoints);
    const position = positionPoint(element(isInteractive ? 'button' : 'span', 'intersection'), point);
    const hintPoint = !result && hintOpen && (
      (step.mode === 'place' && selected && samePoint(point, step.trayPiece)) ||
      (moving && selected && goalIssue(step, point) === '')
    );

    if (occupant) position.append(element('span', `piece-disc ${occupant.side}`, occupant.name));
    if (hintPoint && !occupant) position.append(element('span', 'destination-dot'));
    if (hintPoint && occupant) position.classList.add('hinted');
    if (wrong?.point && samePoint(point, wrong.point)) position.classList.add('bad-point');
    if (result && result.y !== undefined && samePoint(point, result)) position.classList.add('good-point');
    if (result && moving && samePoint(point, step.source)) position.classList.add('origin-point');
    if (!result && moving && selected && samePoint(point, step.source)) position.classList.add('selected');
    if (inspected && samePoint(point, inspected)) position.classList.add('inspected');

    if (isInteractive) {
      position.dataset.point = keyAt(point);
      position.tabIndex = defaultPoint && samePoint(point, defaultPoint) ? 0 : -1;
      position.setAttribute('aria-label', `${occupant ? `${rankNames[occupant.side]}${occupant.name}，` : '空位，'}红方${redFiles[point.x]}路，从红方底线数第 ${10 - point.y} 横线`);
      position.addEventListener('click', () => {
        boardFocus = point;
        handleBoardClick(point, occupant);
      });
    } else {
      position.setAttribute('aria-hidden', 'true');
    }
    fragment.append(position);
  }

  ui.board.replaceChildren(fragment);
  const focusable = ui.board.querySelector('[tabindex="0"]') || ui.board.querySelector('button');
  if (focusable) {
    focusable.tabIndex = 0;
    if (activePoint) focusable.focus({ preventScroll: true });
  }
  renderFiles(step, result);
  const modes = { quiz: '标准开局', zone: '标准开局', identify: '标准开局', file: '路线识别', place: '开局布阵', move: '走法练习', capture: '吃子练习' };
  ui.boardMode.textContent = step.mode === 'quiz' && pieces.length < 32 ? '规则示意' : modes[step.mode];
  renderBoardNote();
}

function placePrompt() {
  if (mobileLayout.matches && activeStep().mode !== 'quiz') ui.boardPrompt.append(ui.taskText);
  else ui.taskOptions.before(ui.taskText);
}

function renderBoardNote() {
  const step = activeStep();
  const message = mobileLayout.matches && step.mode !== 'quiz' ? ui.feedback.textContent : '';
  ui.boardNote.className = message ? 'board-message' : '';
  ui.boardNote.setAttribute('aria-live', message ? 'off' : 'polite');
  if (message) {
    ui.boardNote.textContent = ui.feedback.classList.contains('error') ? '再试一次：' + message : message;
    return;
  }
  ui.boardNote.textContent = inspected
    ? `${rankNames[inspected.side]}${inspected.name}：${rulesByType[inspected.type].rule}`
    : step.mode === 'file' ? '上方是黑方路数，下方是红方路数。'
    : (step.mode === 'move' || step.mode === 'capture') && selected ? `已选中红${step.source.name}，请选择${step.mode === 'capture' ? '要吃的棋子' : '落点'}。`
    : step.mode === 'place' && !activeAnswer() ? '先选任务卡里待摆的棋子，再回到棋盘落子。'
    : '红方在下，黑方在上。';
  if (!inspected && step.mode === 'quiz') ui.boardNote.textContent += '点击棋子可以查看它的走法。';
}

function handleBoardClick(point, occupant) {
  const step = activeStep();
  if (activeAnswer() || step.mode === 'quiz' || step.mode === 'file') {
    if (occupant) {
      inspected = occupant;
      renderBoard();
    }
    return;
  }

  if (step.mode === 'zone') {
    if (inPalace(point, 'red')) answer(point);
    else markWrong({ point }, '这里不在红方九宫。找找靠近红方底线的「×」。');
    return;
  }

  if (step.mode === 'identify') {
    if (occupant.type === step.answer.type && occupant.side === step.answer.side) answer(point);
    else markWrong({ point }, `这是${rankNames[occupant.side]}${occupant.name}，再找找题目指定的棋子。`);
    return;
  }

  if (step.mode === 'place') {
    if (!selected) markWrong({ point }, '先点任务卡里「待摆」的棋子。');
    else if (samePoint(point, step.trayPiece)) answer(point);
    else markWrong({ point }, occupant ? '这里已有棋子，请找一个空着的交叉点。' : '这个点是空的，但不是它的开局位置。');
    return;
  }

  if (samePoint(point, step.source)) {
    selected = true;
    wrong = null;
    setFeedback();
    renderBoard();
    return;
  }
  if (!selected) {
    markWrong({ point }, `先点击棋盘上的红${step.source.name}。`);
    return;
  }
  const issue = goalIssue(step, point);
  if (issue) markWrong({ point }, issue);
  else answer(point);
}

function goalIssue(step, target) {
  const occupant = getAt(step.pieces, target);
  if (step.mode === 'capture' && !occupant) return '这是空点，吃子要点对方的棋子。';
  const issue = movementIssue(step.source, target, step.pieces);
  if (issue) return issue;
  if (step.mode === 'move' && occupant) return '这题只练走棋，请选一个空点。';
  if (step.target && !samePoint(target, step.target)) return '这个落点符合走法，但不是题目指定的位置。';

  const afterMove = [...step.pieces.filter(p => !samePoint(p, step.source) && !samePoint(p, target)), { ...step.source, ...target }];
  const kings = afterMove.filter(p => p.type === 'king');
  if (kings.length === 2 && kings[0].x === kings[1].x && countBetween(kings[0], kings[1], afterMove) === 0) {
    return '这一步会让将和帅照面，不能这样走。';
  }
  const king = kings.find(p => p.side === step.source.side);
  if (king && afterMove.some(p => p.side !== king.side && movementIssue(p, king, afterMove) === '')) {
    return '这一步会让本方主帅被攻击，不能这样走。';
  }
  return '';
}

function countBetween(source, target, pieces) {
  if (source.x === target.x) {
    return pieces.filter(p => p.x === source.x && p.y > Math.min(source.y, target.y) && p.y < Math.max(source.y, target.y)).length;
  }
  return pieces.filter(p => p.y === source.y && p.x > Math.min(source.x, target.x) && p.x < Math.max(source.x, target.x)).length;
}

function movementIssue(source, target, pieces) {
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  const occupant = getAt(pieces, target);
  if (occupant?.side === source.side) return '不能走到己方棋子占据的点。';

  switch (source.type) {
    case 'king':
      if (absX + absY !== 1 || !inPalace(target, source.side)) return '帅（将）只能在九宫内横走或直走一格。';
      break;
    case 'guard':
      if (absX !== 1 || absY !== 1 || !inPalace(target, source.side)) return '仕（士）只能在九宫内斜走一格。';
      break;
    case 'elephant':
      if (absX !== 2 || absY !== 2) return '相（象）要斜着走两格，走成田字。';
      if (hasCrossed(target, source.side)) return '相（象）不能过河。';
      if (getAt(pieces, { x: source.x + dx / 2, y: source.y + dy / 2 })) return '田字中心有棋子，塞住了象眼。';
      break;
    case 'horse': {
      if (absX * absY !== 2) return '马要走日字：一边跨两格，另一边跨一格。';
      const leg = { x: source.x + (absX === 2 ? Math.sign(dx) : 0), y: source.y + (absY === 2 ? Math.sign(dy) : 0) };
      if (getAt(pieces, leg)) return '第一步被棋子挡住了，这叫蹩马腿。';
      break;
    }
    case 'rook':
    case 'cannon': {
      if (dx && dy) return '车和炮都只能沿横线或纵线走。';
      const between = countBetween(source, target, pieces);
      if (source.type === 'cannon' && occupant) {
        if (between !== 1) return between ? '这里隔了不止一个子，炮只能隔一个子吃。' : '中间没有炮架，炮不能吃这个子。';
      } else if (between) {
        return source.type === 'rook' ? '车不能越过挡路的棋子。' : '炮不吃子时不能跳过棋子。';
      }
      break;
    }
    case 'pawn': {
      const forward = source.side === 'red' ? -1 : 1;
      if (dx === 0 && dy === forward) break;
      if (absX === 1 && dy === 0 && hasCrossed(source, source.side)) break;
      return hasCrossed(source, source.side) ? '过河后只能向前或横走一格，不能后退。' : '过河前只能向前走一格。';
    }
  }

  return '';
}

function setFeedback(message = '', type = '') {
  ui.feedback.className = message ? `feedback ${type}` : 'feedback';
  ui.feedback.textContent = message;
  renderBoardNote();
}

function markWrong(choice, message) {
  wrong = choice;
  renderControls();
  renderBoard();
  setFeedback(message, 'error');
}

function answer(result) {
  if (activeAnswer()) return;
  records[levelIndex][stepIndex] = result;
  wrong = null;
  selected = false;
  inspected = null;
  renderControls();
  renderBoard();
  setFeedback(activeStep().success, 'success');
  renderMap();
  saveProgress();
  if (keyboardActivation) ui.nextBtn.focus();
}

let keyboardActivation = false;
document.addEventListener('click', event => { keyboardActivation = event.detail === 0; }, true);

ui.board.addEventListener('keydown', event => {
  const current = event.target.dataset.point;
  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const direction = directions[event.key];
  if (!current || !direction) return;
  event.preventDefault();
  let [x, y] = current.split(',').map(Number);
  const [dx, dy] = direction;
  while (true) {
    x += dx;
    y += dy;
    if (x < 0 || x > 8 || y < 0 || y > 9) break;
    const next = ui.board.querySelector(`[data-point="${x},${y}"]`);
    if (next) {
      event.target.tabIndex = -1;
      next.tabIndex = 0;
      next.focus();
      boardFocus = { x, y };
      break;
    }
  }
});

ui.hintBtn.addEventListener('click', () => {
  hintOpen = !hintOpen;
  renderControls();
  renderBoard();
});

ui.nextBtn.addEventListener('click', () => {
  if (!activeAnswer()) return;
  if (stepIndex + 1 < courses[levelIndex].steps.length) stepIndex++;
  else if (levelIndex + 1 < courses.length) {
    levelIndex++;
    stepIndex = isComplete(levelIndex) ? 0 : records[levelIndex].length;
  } else {
    ui.completionDialog.showModal();
    return;
  }
  renderStep(true);
});

ui.previousBtn.addEventListener('click', () => {
  stepIndex--;
  renderStep(true);
});

ui.referenceList.replaceChildren(...pieceRules.map(rule => {
  const item = element('li', 'reference-row');
  const token = element('span', 'piece-disc red', rule.red);
  token.setAttribute('aria-hidden', 'true');
  const info = element('div', '');
  info.append(element('strong', '', rule.red === rule.black ? rule.red : `${rule.red} / ${rule.black}`), element('p', '', rule.rule));
  item.append(token, info);
  return item;
}));

ui.referenceBtn.addEventListener('click', () => ui.referenceDialog.showModal());
ui.resetBtn.addEventListener('click', () => ui.resetDialog.showModal());
ui.finishReset.addEventListener('click', () => {
  ui.completionDialog.close();
  ui.resetDialog.showModal();
});
ui.confirmReset.addEventListener('click', () => {
  records = courses.map(() => []);
  levelIndex = 0;
  stepIndex = 0;
  ui.resetDialog.close();
  renderStep(true);
});
document.querySelectorAll('[data-close]').forEach(button =>
  button.addEventListener('click', () => button.closest('dialog').close()));

mobileLayout.addEventListener('change', () => {
  placePrompt();
  renderBoardNote();
});

renderStep();
