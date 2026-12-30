import { prefs } from './store.js?v=bfa2d669';

export const characters=['Drop','Kit','Sprout','Ghost'];
export const skins=['Cherry','Lagoon','Grape','Honey'];
const art=[
'.......#......../......#b#......./......#bb#....../.....#wwbb#...../....#wwbbbb#..../...#wbbbbbbb#.../..#bbbbbbbbbb#../.#bbbbbbbbbbbb#./.#bbb#bbbb#bbb#./.#bbb#bbbb#bbb#./.#brrbbbbbbrrb#./.#sbbbb##bbbbs#./..#ssbbbbbbss#../...##ssssss##.../....#######...../...##.....##....',
'.##.........##../.#b#.......#b#../.#rb#######br#../.#rbbbbbbbbbr#../.#bbbbbbbbbbb#../#bbbbbbbbbbbbb#./#bbb#bbbbb#bbb#./#bbb#bbbbb#bbb#./#brwwwb#bwwwrb#./#bwwww###wwwwb#./.#swwwwwwwwws#../..#swwwwwwws#.../...#bbbbbbb#..../..#bb#####bb#.../..###.....###...',
'..####...####.../..#bbb#.#bbb#.../...#bbb#bbb#..../....###b###...../.......#......../...#########..../..#wwbbbbbbb#.../.#wbbbbbbbbbb#../.#bbb#bbbb#bb#../.#bbb#bbbb#bb#../.#brrbb##bbrr#../..#sbbbbbbbs#.../...##sssss##..../.....#####....../....##...##.....',
'.....######...../...##wwbbbb##.../..#wwbbbbbbbb#../.#wwbbbbbbbbbb#./.#wbbbbbbbbbbb#./.#bbb##bbb##bb#./.#bbb##bbb##bb#./.#bbbbbbbbbbbb#./.#brrbb##bbrrb#./#bsbbbbbbbbbbsb#/#bsbbbbbbbbbbsb#/##sbbbbbbbbbbs##/.#sbbbsbbsbbbs#./.#sbb#sbb#sbbs#./..###.####.###..'
];
const cache=new Map();
export function avatar(c=prefs().character,s=prefs().skin){
  c=art[c]?+c:0;
  s=skins[s]?+s:0;
  if(!c&&!s)return 'assets/img/float.png?v=bfa2d669';
  const key=c+'-'+s;
  if(cache.has(key))return cache.get(key);
  const canvas=document.createElement('canvas');
  canvas.width=33;canvas.height=44;
  const g=canvas.getContext('2d');
  const [b,d]=[['#ff6247','#a52246'],['#46ebd5','#1785aa'],['#d589ff','#7e48cd'],['#ffe658','#e78b23']][s];
  const ink='#1b1237',white='#fff2d5';
  function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
  rect(16,0,2,31,ink);
  for(let y=0;y<11;y++){
    const x=[14,10,7,5,4,3,2,2,1,1,0][y];
    rect(x,y+1,33-2*x,1,ink);
    if(y) for(let i=x+1;i<32-x;i++){
      const r=Math.abs(i-16);
      rect(i,y+1,1,1,r<2+y*.27||r>4+y*.7?(i<17?b:d):white);
    }
  }
  rect(0,12,33,1,ink);
  for(let x=0;x<33;x+=8)rect(x,13,1,1,ink);
  const colors={'#':ink,w:white,r:'#ff848e',b:['#50bcff','#ffb149','#8cec73','#d6bbff'][c],s:['#4065df','#ed6744','#31a879','#8765de'][c]};
  art[c].split('/').forEach((row,y)=>[...row].forEach((p,x)=>{if(colors[p])rect(x+1,26+y,1,1,colors[p])}));
  rect(15,30,3,2,ink);
  const url=canvas.toDataURL();
  cache.set(key,url);
  return url;
}
export function dress(){
  document.querySelectorAll('.float,.landing img,.plusArt img').forEach(img=>img.src=avatar());
}
