import test from 'node:test';
import assert from 'node:assert/strict';
import {projects,routes,matchProjects} from '../interactions/projects.js';
import {planets} from '../config/universe.js';
import {nextSelection,focusStep} from '../interactions/expertise.js';
import {projectLink} from '../interactions/chat.js';

test('every satellite opens a non-empty public repository list',()=>{
  assert.equal(typeof projectLink,'function');
  for(const {name} of planets){
    assert.ok(routes[name].length);
    for(const id of routes[name]) assert.match(projects[id][0],/^[a-zA-Z0-9_-]+$/);
    assert.equal(nextSelection(name,name),null);
    assert.equal(nextSelection(name,null),null);
  }
  assert.equal(focusStep(.5,1,true),1);
  assert.equal(focusStep(.5,0,true),0);
});
test('project lookup supports topics, Russian questions and follow-ups',()=>{
  assert.deepEqual(matchProjects('Show RAG'),['assistant']);
  assert.ok(matchProjects('Покажи дашборды').includes('gdp'));
  assert.deepEqual(matchProjects('GitHub link',['sales']),['sales']);
  assert.deepEqual(matchProjects('unrelated'),[]);
});
