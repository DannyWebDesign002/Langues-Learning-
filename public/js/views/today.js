// "New today": the picks that change at midnight, with a tick for what is done.
import { h, icon, plate } from '../dom.js';
import { lang, lessons, me, todayDone, PARTNER } from '../store.js';
import { atOrBelow } from '../ui.js';
import { ofTheDay } from '../daily.js';
import { dayKey } from '../stats.js';

export const todayScene = () => ofTheDay(lessons().scenarios.filter((s) => atOrBelow(s.level)), `${lang()}:scene:${me().level}`)[0];
export function todayLinks() {
  const done = todayDone(); const s = todayScene(); const half = (k) => { const r = me().rounds?.[k]; return r?.day === dayKey() && r.results.length ? `Continue at question ${r.results.length + 1} of ${r.refs.length}` : null; };
  const score = (k) => (done[k] === undefined ? null : `Done, ${done[k]}% right`);
  const list = [
    ['#/practice/round/daily', 'Questions of the day', half('daily') || score('daily') || 'Ten picked for you', 'fresh', done.daily !== undefined],
    ['#/practice/round/test', 'Test of the day', half('test') || score('test') || 'Ten quiz questions at your level', 'review', done.test !== undefined],
    s && [`#/practice/scenario/${s.id}`, 'Conversation of the day', done.chat ? 'Done' : `${s.title}, with a reply from you`, 'casual', !!done.chat],
    [`#/${lang() === 'es' ? 'spanish' : 'italian'}`, 'Phrase and slang of the day', `One to use, one ${PARTNER[lang()]} would text you`, 'phrases', false],
  ].filter(Boolean);
  return h('section', h('h2', 'New today'), h('p.muted', `${new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}. These change every night at midnight.`),
    h('div.linklist.today', list.map(([href, t, d, ic, ok]) => h('a.withplate', { href, class: ok ? 'isdone' : '' }, plate(ic), h('b', t, ok && icon('saved')), h('span', d)))));
}
