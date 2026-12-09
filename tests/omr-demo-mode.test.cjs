const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '../omr-grader.html'), 'utf8');

// 체험 모드 스위치는 공유 스크립트보다 먼저 실행되는 첫 <script> 블록에 있다.
function demoSwitchSource(){
  const marker = html.indexOf('// ---------- 체험 모드 (?demo) ----------');
  const start = html.lastIndexOf('<script>', marker) + '<script>'.length;
  const end = html.indexOf('</script>', marker);
  return html.slice(start, end);
}

function run(search){
  const realStorage = {getItem:() => 'REAL', setItem:() => { throw new Error('실제 저장소에 썼습니다'); }};
  const window = {};
  Object.defineProperty(window, 'localStorage', {configurable:true, enumerable:true, get:() => realStorage});
  const alerts = [];
  const location = {search, pathname:'/forClass/omr-grader.html', replace:() => {}};
  const context = vm.createContext({window, location, URLSearchParams, alert:msg => alerts.push(msg)});
  vm.runInContext(demoSwitchSource(), context);
  return {window, realStorage, alerts};
}

test('일반 주소에서는 실제 localStorage를 그대로 쓴다', () => {
  const {window, realStorage} = run('');
  assert.equal(window.OMR_DEMO, false);
  assert.equal(window.localStorage, realStorage);
});

test('?demo 주소에서는 메모리 저장소로 바꿔 실제 기록을 건드리지 않는다', () => {
  const {window, realStorage} = run('?demo=1');
  assert.equal(window.OMR_DEMO, true);
  const storage = window.localStorage;
  assert.notEqual(storage, realStorage);
  assert.equal(storage.getItem('publicOmrEssayGraderState.v1'), null);
  storage.setItem('publicOmrEssayGraderExamCapture.v1.q1', 'a');
  storage.setItem('other', 'b');
  assert.equal(storage.getItem('other'), 'b');
  assert.equal(storage.length, 2);
  // 시험 캡처 정리 코드가 Object.keys(localStorage)로 키를 훑는다.
  assert.deepEqual(Object.keys(storage), ['publicOmrEssayGraderExamCapture.v1.q1', 'other']);
  storage.removeItem('other');
  assert.equal(storage.key(0), 'publicOmrEssayGraderExamCapture.v1.q1');
  storage.clear();
  assert.equal(storage.length, 0);
});

test('?demo 값 없이도 체험 모드가 켜진다', () => {
  assert.equal(run('?demo').window.OMR_DEMO, true);
});
