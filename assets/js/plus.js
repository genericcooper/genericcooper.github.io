import { $,h } from './dom.js?v=4b70dd13';
import { deckForDay } from './data.js?v=4b70dd13';
import { dateOfDay } from './clock.js?v=4b70dd13';
import { TIERS,topTier } from './score.js?v=4b70dd13';
import { prefs,setPref } from './store.js?v=4b70dd13';
import { avatar,dress,characters,skins } from './avatar.js?v=4b70dd13';
import { hideAd,showAd } from './ads.js?v=4b70dd13';
import { fill } from './sheets.js?v=4b70dd13';
import site from '../../site.config.js?v=4b70dd13';

// Hand-authored estimates. Each row totals 100, with one split wildcard.
const packs=[
 ['🏰','Castle heist','Pick your getaway gear.','Smoke bomb|Secret map|Rusty key|Pocket dragon|Velvet cape|Squeaky boots|Grappling hook|Fake mustache','ABCSBDAS'],
 ['🚀','Space motel','Rate the orbital amenities.','Moon pool|Zero-G beds|Alien buffet|Star balcony|Robot valet|Meteor alarm|Rocket taxi|Comet sauna','SBCSADBA'],
 ['🪄','Tiny powers','Which little trick wins?','Find lost keys|Toast by touch|Skip ads|Talk to ants|Refill coffee|Dry socks|Mute hiccups|Pause rain','ABSCABCS'],
 ['🌙','Midnight diner','Build a late-night feast.','Waffle fries|Cold pizza|Pickle shake|Disco fries|Cherry pie|Burnt toast|Onion rings|Pancake stack','SADBACAS'],
 ['🌋','Lava island','Choose your escape route.','Hang glider|Rubber duck|Ice bridge|Sky whale|Mine cart|Pogo stick|Jetpack|Rope swing','ADBSBCSA'],
 ['🐾','Dungeon pets','Who gets a spot in your party?','Fire kitten|Moss turtle|Giant moth|Healing bee|Loot goblin|Angry goose|Cloud pup|Bat wizard','SACSBDAB']
];
const votes=[[48,29,14,6,3],[24,42,21,9,4],[12,23,41,17,7],[6,14,24,38,18],[4,7,15,25,49]];
export const challenges=packs.map(([emoji,label,sub,names,ranks],i)=>({
  id:'plus-'+i,plus:true,goal:65+i*5,label,title:label,emoji,sub,
  items:names.split('|').map((name,j)=>{
    const wild=j===(i+2)%8;
    const crowd=votes[TIERS.indexOf(ranks[j])].slice();
    if(wild){
      const a=topTier(crowd),b=a===0?1:a-1;
      const lo=Math.floor((crowd[a]+crowd[b]-1)/2);
      crowd[a]+=crowd[b]-lo; crowd[b]=lo;
    }
    return {id:'p'+i+'-'+j,name,label:name,crowd,modal:TIERS[topTier(crowd)],wild,line:wild?'The closest call of the bunch.':name+' takes '+TIERS[topTier(crowd)]+' tier.'};
  })
}));
const btn=(name,onclick,cls='pill')=>h('button',{type:'button',class:cls,onclick},name);
const title=t=>h('h3',{},t);
const note=t=>h('p',{},t);
const section=(t,...content)=>h('section',{},title(t),...content);
function stats(days,plays,book){
  const counts=TIERS.map(()=>0),takes=[];
  let hits=0,wins=0,total=0,perfect=0;
  for(const day of days){
    const game=plays[day];
    total+=game.score;
    if(game.score===100)perfect++;
    for(const card of deckForDay(book,day).items){
      const pick=game.picks[card.id];
      if(!Number.isInteger(pick)||!TIERS[pick])continue;
      counts[pick]++;
      if(topTier(card.crowd)===pick){hits++;if(card.wild)wins++}
      else takes.push({day,name:card.label,tier:TIERS[pick],share:card.crowd[pick]});
    }
  }
  const n=days.length;
  const recent=days.slice(-7);
  const avg=list=>Math.round(list.reduce((sum,d)=>sum+plays[d].score,0)/list.length);
  const previous=days.slice(-14,-7);
  const change=previous.length?avg(recent)-avg(previous):0;
  const bars=days.slice(-7).map(d=>h('li',{},'Day '+d,h('meter',{min:0,max:100,value:plays[d].score,'aria-label':'Crowd Match'}),plays[d].score+'%'));
  return h('div',{},title('Your last seven drops'),
    n?h('ol',{class:'history'},bars):note('Finish a daily drop to see your score chart. Try a challenge or design your character now.'),
    n>0&&note('Recent average '+avg(recent)+'%'+(previous.length?' · '+(change>0?'+':'')+change+' points vs. the previous '+previous.length+(previous.length===1?' game.':' games.'):'.')),
    section('All-time stats · '+n+(n===1?' daily drop':' daily drops'),h('div',{class:'metrics'},
      [[n?Math.round(total/n)+'%':'—','Average'],[hits+' / '+n*8,'Exact picks'],[wins+' / '+n,'Wildcards'],[perfect,'Perfect games']].map(([v,k])=>h('div',{},h('strong',{},v),k)))),
    section('Where you put your cards',h('div',{class:'spread'},counts.map((v,i)=>h('b',{'data-t':i},TIERS[i]+' × '+v)))),
    section('Your boldest picks',takes.length?takes.sort((a,b)=>a.share-b.share).slice(0,3).map(t=>note('Day '+t.day+' · '+t.name+' in '+t.tier+' tier · '+t.share+'% agreed')):note('Pick a different tier from the crowd to see it here.'),note('Based on estimated crowd choices. Only daily results saved in this browser count.')));
}
function archive(book,today,plays,play,review){
  const list=h('div',{class:'pastList'}),search=h('input',{type:'search',placeholder:'Search by deck, day or date','aria-label':'Search archive'});
  const past=[];
  for(let day=today-1;day>0;day--){
    const date=dateOfDay(day,book.launch).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
    past.push({day,date,label:deckForDay(book,day).label});
  }
  function update(){
    const query=search.value.trim().toLowerCase();
    list.replaceChildren();
    const found=past.filter(x=>/^\d+$/.test(query)?x.day===Number(query):('day '+x.day+' '+x.date+' '+x.label).toLowerCase().includes(query));
    if(!found.length)list.append(note(past.length?'No matching drops.':'The first deck arrives here tomorrow.'));
    let offset=0;
    const more=btn('Show more',add);
    function add(){
      more.remove();
      for(const {day,date,label} of found.slice(offset,offset+24)){
        const deck=deckForDay(book,day),saved=plays[day];
        list.append(h('div',{class:'pastRow'},h('div',{},h('small',{},'Day '+day+' · '+date),h('strong',{},label)),
          saved&&btn(saved.score+'%',()=>review(day,deck,saved)),btn(saved?'Replay':'Play',()=>play(deck,day))));
      }
      offset+=24;
      if(offset<found.length)list.append(more);
    }
    add();
  }
  search.oninput=update;update();
  return h('div',{},title('Full archive'),note('Play any past drop for practice. Tap a saved score to revisit the original result. Replays leave your record intact.'),search,list);
}
function studio(){
  function choose(key,labels){
    const row=h('div',{class:'wardrobe'});
    function render(){
      [...row.children].forEach((el,i)=>{
        el.setAttribute('aria-pressed',String(i===(prefs()[key]||0)));
        el.firstChild.src=key==='skin'?avatar(prefs().character,i):avatar(i,prefs().skin);
      });
    }
    labels.forEach((label,i)=>row.append(btn([h('img',{alt:''}),label],()=>{
      setPref(key,i);dress();update();
    },'costume')));
    return {row,render};
  }
  const a=choose('character',characters),b=choose('skin',skins);
  function update(){a.render();b.render()}
  update();
  return h('div',{},title('Pick a character'),a.row,section('Umbrella skin',b.row),
    section('Animated scorecards',note('Your look appears on the home screen, landings and scorecards. Finish a daily drop or challenge and choose Animated card to preview and save a GIF. Your picks stay hidden.')));
}
export function buildPlus(plays,book,today,practise,show){
  const body=h('div',{class:'plusBody'}),nav=h('div',{class:'plusNav'});
  const leave=fn=>(...args)=>{$('#plus').close();fn(...args)};
  const play=leave(practise);
  const tabs={
    Stats:()=>stats(Object.keys(plays).map(Number).filter(d=>d>0&&d<=today).sort((a,b)=>a-b),plays,book),
    Archive:()=>archive(book,today,plays,play,leave(show)),
    Challenges:()=>h('div',{},title('Plus challenges'),note('Eight cards each. Reach the target for a star. Replay freely without touching your streak.'),
      challenges.map((deck,i)=>{
        const best=prefs()[deck.id],goal=deck.goal;
        return btn([h('span',{},deck.emoji),h('span',{},deck.label,h('small',{},'Target '+goal+'% · '+(best==null?'Unplayed':'Best '+best+'%'))),best>=goal?'★':'▶'],()=>play(deck),'quest');
      })),
    Studio:studio
  };
  function select(key){
    for(const el of nav.children)el.setAttribute('aria-pressed',String(el.textContent===key));
    body.replaceChildren(tabs[key]());
    $('#plus').scrollTop=0;
  }
  Object.keys(tabs).forEach(k=>{
    const button=btn(k,()=>select(k),'tabPlus');
    button.dataset.tab=k;
    nav.append(button);
  });
  const ad=btn('',()=>{
    setPref('noAds',!prefs().noAds);
    if(prefs().noAds){hideAd('leaderboard');hideAd('result')}
    else {if(['intro','results'].includes(document.body.dataset.state))showAd('leaderboard');if(document.body.dataset.state==='results')showAd('result')}
    sync();
  });
  function sync(){ad.textContent='Ad-free '+(prefs().noAds?'ON':'OFF');ad.setAttribute('aria-pressed',String(!!prefs().noAds))}
  sync();
  fill('plus','TierDrop Plus',h('div',{class:'plusArt'},h('img',{src:avatar(),alt:''})),
    h('div',{class:'freeRow'},h('span',{},'Free preview · No payment'),ad),nav,body,
    site.supportUrl&&section('Support TierDrop',h('a',{href:site.supportUrl,class:'pill'},'Leave a tip on Stripe')),
    section('Feedback',h('a',{href:'mailto:'+site.email+'?subject=TierDrop%20Plus%20feedback'},'Send Plus feedback')));
  select('Stats');
}
