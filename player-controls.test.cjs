const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('live speed, section jumps and restart share the player controls', () => {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      style: {}, classList: {add(){},remove(){},contains(){return true}},
      firstElementChild: {style:{}}, children: [], dataset: {},
      setAttribute(){}, addEventListener(){}, replaceChildren(){this.children=[]},
      append(child){this.children.push(child); this.firstElementChild=this.children[0]},
      clientHeight: 500, scrollHeight: 1500, scrollTop: 0
    });
    return elements.get(id);
  }
  const document = {getElementById:element,addEventListener(){},createElement(){
    const section = {getBoundingClientRect(){return {top:165 + element('words').children.indexOf(section)*250 - element('scroller').scrollTop}}};
    return section;
  }};
  const sandbox = {document,window:{innerHeight:600,innerWidth:400,addEventListener(){},matchMedia:()=>({addEventListener(){}})},
    Store:{data:{songs:{one:{title:'Test',text:'First\nline\n\nChorus\n\nBridge',pace:{mode:'time',duration:100},fontPortrait:40}}}},
    navigator:{}, performance, setTimeout:()=>1,clearTimeout(){}, requestAnimationFrame:()=>1,cancelAnimationFrame(){},
    ResizeObserver:class{observe(){}},toast(){}};
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync('player.js','utf8')+"\nPlayer.open(['one'])",sandbox);
  element('liveSpeed').oninput({target:{value:'150'}});
  assert.equal(element('speedLabel').textContent,'150%');
  for(const position of [250,500,500]) {
    element('pSection').onclick();
    assert.equal(element('scroller').scrollTop,position);
  }
  element('pRestart').onclick();
  assert.equal(element('scroller').scrollTop,0);
});
