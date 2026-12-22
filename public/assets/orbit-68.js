(() => {
  const sky=document.getElementById('site-bg'), hero=document.querySelector('.hero');
  if(!sky || !hero)return;
  const layer=document.createElement('div');
  layer.className='orbit-float';
  // Local regions of the original artwork, in desktop source pixels.
  const rocks=[
    ['west',19,423,185,191],
    ['east',1466,458,170,142],
    ['near',0,642,357,299],
    ['far',1430,675,242,209]
  ];
  for(const [name,x,y,w,h] of rocks){
    const tile=document.createElement('span');
    tile.className='orbit-'+name;
    const set=(key,value)=>tile.style.setProperty('--'+key,value+'%');
    set('x',100*x/1672);set('w',100*w/1672);
    set('sx',100*1672/w);set('px',100*x/(1672-w));
    // Portrait wallpaper has an additional 802 rows of dark sky.
    for(const [suffix,extra] of [['',0],['-p',802]]){
      const height=941+extra;
      set('y'+suffix,100*(y+extra)/height);set('h'+suffix,100*h/height);
      set('sy'+suffix,100*height/h);set('py'+suffix,100*(y+extra)/(height-h));
    }
    tile.append(document.createElement('i'));
    layer.append(tile);
  }
  sky.append(layer);
  if(!window.IntersectionObserver)return;
  new IntersectionObserver(([entry])=>{
    sky.classList.toggle('orbit-reading', entry.boundingClientRect.top < 0 && entry.intersectionRatio < .68);
  },{threshold:[0,.68,1]}).observe(hero);
})();
