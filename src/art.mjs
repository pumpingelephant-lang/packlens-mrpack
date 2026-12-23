// Original isometric illustration for the offline app. No game textures.
export function island(){
  const out=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 454 240" aria-hidden="true" class="island">'];
  const add=s=>out.push(s);
  add('<defs><linearGradient id="ray" x2="0" y2="1"><stop stop-color="#78f5db" stop-opacity="0"/><stop offset="1" stop-color="#78f5db" stop-opacity=".36"/></linearGradient>');
  const colors={grass:['#67dfad','#298777','#115767'],mint:['#7aeac1','#2e9a85','#146579'],stone:['#7eabc3','#466788','#304c6a'],water:['#55cfea','#2681b5','#185b86'],soil:['#559b98','#365470','#243d5a'],gold:['#ffcb72','#cc8645','#995851'],ice:['#adeeda','#62c8ad','#40988c']};
  for(const [k,[a,b,c]] of Object.entries(colors)){
    add('<g id="blk-'+k+'"><path d="M0 0l16 8v16L0 16" fill="'+b+'"/><path d="M16 8L32 0v16l-16 8" fill="'+c+'"/><path d="M0 0l16-8 16 8-16 8z" fill="'+a+'"/><path d="M0 0l16 8L32 0" fill="none" stroke="#d8fff4" stroke-opacity=".22"/></g>');
  }
  add('<g id="fir"><path fill="#264762" d="M-4-20h8V1l-4 3-4-3z"/><path d="M-20-20L0-10l20-10L0-42z" fill="#26a982"/><path d="M0-10l20-10L0-42z" fill="#177674"/><path d="M-15-34L0-26l15-8L0-54z" fill="#52d995"/><path d="M0-26l15-8L0-54z" fill="#1c9583"/><path d="M-10-46L0-41l10-5L0-63z" fill="#95f3ad"/><path d="M0-41l10-5L0-63z" fill="#42bb89"/></g></defs>');
  const use=(k,x,y)=>add('<use href="#'+k+'" x="'+x+'" y="'+y+'"/>');
  add('<g fill="#98f2e1" opacity=".6">');
  for(let i=0;i<42;i++)add('<rect x="'+(40+i*79%398)+'" y="'+(11+i*i*23%213)+'" width="'+(i%3===0?3:1.7)+'" height="2"/>');
  add('</g><g fill="none" stroke="#8bf6e1" stroke-opacity=".16"><path d="M14 148L255 28l182 91-240 120M34 172l241-120 176 88M84 196L351 63M162 228L419 100M82 114l243 121M148 80l243 121M213 48l232 116"/></g>');
  add('<g fill="#8dc6db" opacity=".22"><path d="M26 94h22V84h22V72h30v9h13v7h22v6zM323 55h18V44h15V31h33v11h23v6h21v7z"/></g>');
  add('<path d="M97 104L228 38l141 71-131 65z" stroke="#6be5d5" stroke-dasharray="5 6" fill="none" opacity=".65"/>');
  const block=(i,j,z,k)=>use('blk-'+k,216+(i-j)*16,60+(i+j)*8-z*16);
  for(let d=0;d<=14;d++){
    for(let i=0;i<=7;i++){
      const j=d-i;
      if(j<0||j>7||(i===0||i===7)&&(j===0||j===7))continue;
      if(i===7||j===7||i===6&&j===6||i===0||j===0){
        if((i*j)%4!==0)block(i,j,-2,'soil');
        block(i,j,-1,(i+j)%2===1?'soil':'stone');
      }
      const channel=i===4&&j<=4||j===4&&i>=4||i===5&&j===3;
      block(i,j,0,channel?'water':(i+j*3)%3?'grass':'mint');
      if(i<3&&j<4)block(i,j,1,(i+j)%3?'mint':'grass');
      if(i===1&&j===2)use('fir',216,63);
      if(i===2&&j===3)use('fir',216,81);
      if(i===5&&j===1)use('fir',296,107);
      if(i===2&&j===6)use('fir',168,124);
      if(i===0&&j===4)use('fir',168,92);
      if(i===3&&j===5)block(i,j,1,'ice');
      if(i===5&&j===6)block(i,j,1,'gold');
    }
  }
  add('<path d="M264 156l16-8v47l-16 8z" fill="#50bce5" opacity=".9"/><path d="M267 160v36m8-42v31" stroke="#98faff" stroke-width="2"/>');
  add('<path d="M112 16v90l120 60 120-60V16z" fill="url(#ray)" opacity=".45"/><path d="M109 98l123 61 123-61" stroke="#a8ffea" stroke-width="2" fill="none"/><path d="M100 82V59l34-17m192 0 34 17v23M100 125v21l34 17m192 0 34-17v-21" fill="none" stroke="#77dccb" stroke-width="2.4"/>');
  use('blk-ice',68,134);use('blk-gold',353,162);use('blk-grass',109,193);
  add('<g transform="translate(335 62)"><path d="M0-25L22-13V13L0 25l-22-12V-13z" fill="#1e5d60" stroke="#adffdd" stroke-width="2"/><path d="M-10 0l7 7L10-7" fill="none" stroke="#a0ffdb" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/></g></svg>');
  return out.join('');
}
